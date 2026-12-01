import 'server-only';

import { randomUUID } from 'node:crypto';
import {
  AuditAction,
  AuditStatus,
  InquiryPriority,
  MediaAssetStatus,
  NotificationPriority,
  NotificationType,
  Prisma,
} from '@prisma/client';

import { createAuditLog, errorMetadata, getRequestContext } from '@/lib/audit';
import { checkOcularVisitSlotCapacity } from '@/lib/ocular-visit-slots';
import {
  PaymentProofError,
  storePaymentProofScreenshot,
  storeVisitorIdentificationPhoto,
  type StoredPaymentProof,
} from '@/lib/payment-proof-storage';
import { prisma } from '@/lib/prisma';
import { dispatchZeniConfirmationEmail } from '@/services/chatbot/pending-inquiry-queue';

const URGENT_PATTERN = /\b(asap|urgent|today|immediately|right away)\b/i;

export class InquiryError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = 'InquiryError';
  }
}

function requiredText(value: unknown, label: string, maxLength = 255) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new InquiryError(`${label} is required.`);
  }

  return value.trim().slice(0, maxLength);
}

function optionalText(value: unknown, maxLength = 255) {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, maxLength) : null;
}

function inquiryReference() {
  const date = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  return `INQ-${date}-${randomUUID().slice(0, 8).toUpperCase()}`;
}

function publicPriority(message: string, isDownpaymentBooking: boolean) {
  if (isDownpaymentBooking) return InquiryPriority.HIGH;
  return URGENT_PATTERN.test(message) ? InquiryPriority.HIGH : InquiryPriority.NORMAL;
}

async function parseSubmissionBody(request: Request): Promise<{
  fields: Record<string, unknown>;
  paymentProofFile: File | null;
  visitorPhotoFile: File | null;
}> {
  const contentType = request.headers.get('content-type')?.toLowerCase() ?? '';
  if (contentType.includes('multipart/form-data')) {
    const formData = await request.formData();
    const fields: Record<string, unknown> = {};
    let paymentProofFile: File | null = null;
    let visitorPhotoFile: File | null = null;

    for (const [key, value] of formData.entries()) {
      if (key === 'paymentProof') {
        if (value instanceof File && value.size > 0) {
          paymentProofFile = value;
        }
        continue;
      }
      if (key === 'visitorPhoto') {
        if (value instanceof File && value.size > 0) {
          visitorPhotoFile = value;
        }
        continue;
      }
      if (typeof value === 'string') {
        fields[key] = value;
      }
    }

    return { fields, paymentProofFile, visitorPhotoFile };
  }

  const fields = (await request.json()) as Record<string, unknown>;
  return { fields, paymentProofFile: null, visitorPhotoFile: null };
}

async function recordSubmissionActivity(
  db: Prisma.TransactionClient,
  input: {
    inquiryId: string;
    reference: string;
    sourcePage: string;
    performedBy: string;
    proofAssetId?: string | null;
    visitorPhotoAssetId?: string | null;
  },
) {
  const proofSuffix = input.proofAssetId
    ? ` Payment proof screenshot stored (Asset ID: ${input.proofAssetId}).`
    : '';
  const photoSuffix = input.visitorPhotoAssetId
    ? ` Visitor identification photo stored (Asset ID: ${input.visitorPhotoAssetId}).`
    : '';
  const action = input.proofAssetId
    ? 'booking_payment_submitted'
    : input.sourcePage === 'booking_ocular_visit'
      ? 'ocular_visit_scheduled'
      : 'submitted';
  return db.inquiryActivity.create({
    data: {
      inquiryId: input.inquiryId,
      action,
      description: `Submission ${input.reference} was recorded from ${input.sourcePage}.${proofSuffix}${photoSuffix}`,
      performedBy: input.performedBy,
    },
  });
}

function parseOptionalIsoDate(raw: string | null): Date | null {
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const parsed = new Date(`${raw}T08:00:00+08:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export async function submitInquiry(request: Request) {
  const { fields: body, paymentProofFile, visitorPhotoFile } = await parseSubmissionBody(request);
  const sourcePage = optionalText(body.sourcePage, 80) ?? 'contact_us';
  const fullName = requiredText(body.fullName ?? body.name, 'Full name', 180);
  const phoneNumber = requiredText(body.phoneNumber ?? body.phone, 'Phone number', 40);
  const email = requiredText(body.email, 'Email', 255).toLowerCase();
  const rawMessage = requiredText(body.message, 'Message', 2700);
  const eventInterest = optionalText(body.eventInterest ?? body.subject, 180);
  const packageInterest = optionalText(body.packageInterest, 255);
  const preferredContactTime = optionalText(body.preferredContactTime, 100);

  const isBookingDownpayment = sourcePage === 'booking_downpayment';
  const isBookingOcularVisit = sourcePage === 'booking_ocular_visit';
  const isBookingInquiry = sourcePage === 'booking_inquiry';

  const bookingReference = optionalText(body.bookingReference, 80);
  const facebookAccount = optionalText(body.facebookAccount, 180);
  const eventTheme = optionalText(body.eventTheme, 120);
  const eventDateIso = optionalText(body.eventDate, 20);
  const eventDateReadable = optionalText(body.eventDateReadable, 80);
  const rawGuestCount = Number(body.guestCount);
  const guestCount =
    Number.isFinite(rawGuestCount) && rawGuestCount > 0 ? Math.round(rawGuestCount) : undefined;
  const estimatedTotalLabel = optionalText(body.estimatedTotalLabel, 80);
  const downpaymentLabel = optionalText(body.downpaymentLabel, 80);
  const remainingBalanceLabel = optionalText(body.remainingBalanceLabel, 80);
  const paymentChannel = optionalText(body.paymentChannel, 60);
  const paymentMode = optionalText(body.paymentMode, 30);
  const paymentModeLabel = optionalText(body.paymentModeLabel, 80);
  const paymentSenderName = optionalText(body.paymentSenderName, 180);
  const paymentReferenceNumber = optionalText(body.paymentReferenceNumber, 120);
  const paymentAmountPhp = optionalText(body.paymentAmountPhp, 40);
  const paymentTargetAccountName = optionalText(body.paymentTargetAccountName, 180);
  const paymentTargetAccountNumber = optionalText(body.paymentTargetAccountNumber, 80);
  const paymentTargetAccountType = optionalText(body.paymentTargetAccountType, 80);
  const ocularVisitDateIso = optionalText(body.ocularVisitDate, 20);
  const ocularVisitDateReadable = optionalText(body.ocularVisitDateReadable, 80);
  const ocularVisitTimeSlot = optionalText(body.ocularVisitTimeSlot, 40);
  const clientNotes = optionalText(body.clientNotes, 500);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new InquiryError('Please enter a valid email address.');
  }

  if (rawMessage.length < 10) {
    throw new InquiryError('Please write your message before submitting.');
  }

  if (isBookingDownpayment && !paymentProofFile) {
    throw new InquiryError(
      'A payment proof screenshot (PNG, JPG, or WebP) is required to submit your booking downpayment.',
      400,
    );
  }

  if (isBookingOcularVisit) {
    if (!ocularVisitDateIso || !/^\d{4}-\d{2}-\d{2}$/.test(ocularVisitDateIso)) {
      throw new InquiryError('Please select a valid ocular visit date.', 400);
    }
    if (!ocularVisitTimeSlot) {
      throw new InquiryError('Please pick one of the available ocular visit time slots.', 400);
    }
  }

  const reference = inquiryReference();
  const displayReference = bookingReference || reference;

  let storedProof: StoredPaymentProof | null = null;
  if (paymentProofFile) {
    storedProof = await storePaymentProofScreenshot({
      file: paymentProofFile,
      bookingReference: displayReference,
    });
  }

  let storedVisitorPhoto: StoredPaymentProof | null = null;
  if (visitorPhotoFile) {
    storedVisitorPhoto = await storeVisitorIdentificationPhoto({
      file: visitorPhotoFile,
      visitReference: displayReference,
    });
  }

  const requestedEventDate = parseOptionalIsoDate(
    isBookingOcularVisit ? ocularVisitDateIso : eventDateIso,
  );
  const priority = publicPriority(rawMessage, isBookingDownpayment);

  const { inquiry, proofAssetId, visitorPhotoAssetId, sharedOcularSlot } =
    await prisma.$transaction(
      async (transaction) => {
        let isSharedOcular = false;
        if (isBookingOcularVisit && ocularVisitDateIso && ocularVisitTimeSlot) {
          const capacity = await checkOcularVisitSlotCapacity(
            {
              isoDate: ocularVisitDateIso,
              timeSlot: ocularVisitTimeSlot,
            },
            transaction,
          );
          if (!capacity.ok) {
            throw new InquiryError(capacity.reason, capacity.status);
          }
          isSharedOcular = capacity.isSharedWithAnotherClient;
        }

        let createdProofAssetId: string | null = null;
        if (storedProof) {
          const asset = await transaction.mediaAsset.create({
            data: {
              provider: storedProof.provider,
              bucket: storedProof.bucket,
              objectPath: storedProof.objectPath,
              checksum: storedProof.checksum,
              mimeType: storedProof.mimeType,
              originalFilename: storedProof.originalFilename,
              byteSize: storedProof.byteSize,
              status: MediaAssetStatus.PUBLISHED,
              publicUrl: storedProof.publicUrl,
              createdBy: email,
            },
            select: { id: true },
          });
          createdProofAssetId = asset.id;
        }

        let createdVisitorPhotoAssetId: string | null = null;
        if (storedVisitorPhoto) {
          const photoAsset = await transaction.mediaAsset.create({
            data: {
              provider: storedVisitorPhoto.provider,
              bucket: storedVisitorPhoto.bucket,
              objectPath: storedVisitorPhoto.objectPath,
              checksum: storedVisitorPhoto.checksum,
              mimeType: storedVisitorPhoto.mimeType,
              originalFilename: storedVisitorPhoto.originalFilename,
              byteSize: storedVisitorPhoto.byteSize,
              status: MediaAssetStatus.PUBLISHED,
              publicUrl: storedVisitorPhoto.publicUrl,
              createdBy: email,
            },
            select: { id: true },
          });
          createdVisitorPhotoAssetId = photoAsset.id;
        }

        const proofMetadataLines =
          storedProof && createdProofAssetId
            ? [
                `Payment Proof Asset ID: ${createdProofAssetId}`,
                `Payment Proof File: ${storedProof.originalFilename} (${storedProof.mimeType}, ${storedProof.byteSize} bytes)`,
                `Payment Proof SHA-256: ${storedProof.checksum}`,
                `Payment Proof URL: ${storedProof.publicUrl}`,
              ]
            : [];

        const visitorPhotoLines =
          storedVisitorPhoto && createdVisitorPhotoAssetId
            ? [
                `Visitor ID Photo Asset ID: ${createdVisitorPhotoAssetId}`,
                `Visitor ID Photo File: ${storedVisitorPhoto.originalFilename} (${storedVisitorPhoto.mimeType}, ${storedVisitorPhoto.byteSize} bytes)`,
                `Visitor ID Photo URL: ${storedVisitorPhoto.publicUrl}`,
              ]
            : [];

        const ocularSharingLine =
          isBookingOcularVisit && isSharedOcular
            ? [
                'Ocular Slot Arrangement: Shared 1-hour slot (2 of 2 clients scheduled · 30 minutes each).',
              ]
            : [];

        const finalMessage = [
          ...(rawMessage ? [rawMessage] : []),
          ...ocularSharingLine,
          ...proofMetadataLines,
          ...visitorPhotoLines,
        ]
          .join('\n')
          .slice(0, 3000);

        const created = await transaction.inquiry.create({
          data: {
            inquiryReference: reference,
            fullName,
            phoneNumber,
            email,
            preferredContactTime: preferredContactTime ?? ocularVisitTimeSlot,
            message: finalMessage,
            eventInterest,
            packageInterest,
            requestedEventDate,
            sourcePage,
            priority,
          },
        });

        await recordSubmissionActivity(transaction, {
          inquiryId: created.id,
          reference,
          sourcePage,
          performedBy: fullName,
          proofAssetId: createdProofAssetId,
          visitorPhotoAssetId: createdVisitorPhotoAssetId,
        });

        await transaction.notification.create({
          data: {
            title: isBookingDownpayment
              ? 'New booking downpayment & proof submitted'
              : isBookingOcularVisit
                ? 'New ocular visit scheduled'
                : 'New inquiry submitted',
            message: isBookingDownpayment
              ? `${fullName} submitted downpayment proof via ${paymentChannel ?? 'payment channel'}${paymentReferenceNumber ? ` (Ref: ${paymentReferenceNumber})` : ''} for admin verification.`
              : isBookingOcularVisit
                ? `${fullName} scheduled an ocular visit for ${ocularVisitDateReadable || ocularVisitDateIso || 'upcoming date'}${ocularVisitTimeSlot ? ` at ${ocularVisitTimeSlot}` : ''}${createdVisitorPhotoAssetId ? ' (visitor ID photo attached)' : ''}.`
                : `New inquiry submitted by ${fullName}${eventInterest ? ` for ${eventInterest}` : ''}.`,
            type: NotificationType.INQUIRY,
            priority:
              isBookingDownpayment || isBookingOcularVisit
                ? NotificationPriority.HIGH
                : NotificationPriority.MEDIUM,
            relatedModule: 'inquiries',
            relatedRecordId: created.id,
            source: sourcePage,
          },
        });

        return {
          inquiry: created,
          proofAssetId: createdProofAssetId,
          visitorPhotoAssetId: createdVisitorPhotoAssetId,
          sharedOcularSlot: isSharedOcular,
        };
      },
      { maxWait: 10_000, timeout: 15_000 },
    );

  const paymentVerification =
    storedProof && proofAssetId
      ? {
          bookingReference: displayReference,
          channel: paymentChannel,
          paymentMode,
          senderName: paymentSenderName,
          referenceNumber: paymentReferenceNumber,
          amountPhp: paymentAmountPhp,
          targetAccountName: paymentTargetAccountName,
          targetAccountNumber: paymentTargetAccountNumber,
          targetAccountType: paymentTargetAccountType,
          proofAssetId,
          proofFileName: storedProof.originalFilename,
          proofMimeType: storedProof.mimeType,
          proofByteSize: storedProof.byteSize,
          proofChecksum: storedProof.checksum,
          proofUrl: storedProof.publicUrl,
          proofStorageProvider: storedProof.provider,
        }
      : null;

  const visitorPhoto =
    storedVisitorPhoto && visitorPhotoAssetId
      ? {
          assetId: visitorPhotoAssetId,
          fileName: storedVisitorPhoto.originalFilename,
          mimeType: storedVisitorPhoto.mimeType,
          byteSize: storedVisitorPhoto.byteSize,
          checksum: storedVisitorPhoto.checksum,
          url: storedVisitorPhoto.publicUrl,
        }
      : undefined;

  let emailDelivery: {
    emailSent: boolean;
    emailQueued: boolean;
    savedToSheet: boolean;
  } = { emailSent: false, emailQueued: false, savedToSheet: false };

  if (isBookingDownpayment || isBookingOcularVisit || isBookingInquiry) {
    const submissionKind = isBookingDownpayment
      ? 'booking'
      : isBookingOcularVisit
        ? 'ocular_visit'
        : 'inquiry';

    const dispatchResult = await dispatchZeniConfirmationEmail(
      {
        submissionKind,
        referenceNumber: displayReference,
        fullName,
        email,
        phone: phoneNumber,
        facebookAccount: facebookAccount ?? undefined,
        eventType: isBookingOcularVisit ? 'Ocular Visit' : (eventInterest ?? undefined),
        eventTheme: eventTheme ?? undefined,
        packageName: packageInterest ?? undefined,
        guestCount,
        targetDateIso: eventDateIso ?? undefined,
        targetDateReadable: eventDateReadable ?? undefined,
        estimatedTotalLabel: estimatedTotalLabel ?? undefined,
        downpaymentLabel: downpaymentLabel ?? undefined,
        remainingBalanceLabel: remainingBalanceLabel ?? undefined,
        paymentChannel: paymentChannel ?? undefined,
        paymentModeLabel: paymentModeLabel ?? undefined,
        paymentSenderName: paymentSenderName ?? undefined,
        paymentReferenceNumber: paymentReferenceNumber ?? undefined,
        proofFileName: storedProof?.originalFilename,
        siteVisitDateIso: ocularVisitDateIso ?? undefined,
        siteVisitDateReadable: ocularVisitDateReadable ?? undefined,
        siteVisitTimeSlot: ocularVisitTimeSlot ?? undefined,
        visitorPhotoFileName: storedVisitorPhoto?.originalFilename,
        visitorPhotoUrl: storedVisitorPhoto?.publicUrl,
        notes: clientNotes ?? undefined,
        sourceLabel: isBookingDownpayment
          ? 'Book Now — Event Booking'
          : isBookingOcularVisit
            ? 'Book Now — Ocular Visit'
            : 'Book Now — Event Inquiry',
      },
      { skipInquiryUpsert: true },
    ).catch(() => ({ savedToSheet: false, emailSent: false, emailQueued: false }));

    emailDelivery = {
      emailSent: dispatchResult.emailSent,
      emailQueued: dispatchResult.emailQueued,
      savedToSheet: dispatchResult.savedToSheet,
    };
  }

  await createAuditLog({
    userId: null,
    userName: fullName,
    userRole: 'PUBLIC',
    action: AuditAction.SUBMISSION,
    module: 'Inquiries',
    description: isBookingDownpayment
      ? `${fullName} submitted booking downpayment ${reference} with verified payment screenshot.`
      : isBookingOcularVisit
        ? `${fullName} scheduled ocular visit ${reference}${visitorPhotoAssetId ? ' with visitor identification photo' : ''}.`
        : `${fullName} submitted inquiry ${reference}.`,
    status: AuditStatus.SUCCESS,
    ...getRequestContext(request),
    newValues: {
      inquiryReference: reference,
      bookingReference: displayReference,
      email,
      phoneNumber,
      preferredContactTime: preferredContactTime ?? ocularVisitTimeSlot,
      eventInterest,
      packageInterest,
      priority,
      sourcePage,
      emailSent: emailDelivery.emailSent,
      emailQueued: emailDelivery.emailQueued,
      ...(paymentVerification ? { paymentVerification } : {}),
      ...(visitorPhoto ? { visitorPhoto } : {}),
    },
  });

  return {
    id: inquiry.id,
    inquiryReference: reference,
    bookingReference: displayReference,
    emailSent: emailDelivery.emailSent,
    emailQueued: emailDelivery.emailQueued,
    emailRecipient: email,
    message: isBookingDownpayment
      ? 'Your booking and payment screenshot have been submitted for admin verification.'
      : isBookingOcularVisit
        ? sharedOcularSlot
          ? 'Your shared 30-minute ocular visit slot has been scheduled and delivered to Zion Events Place.'
          : 'Your ocular visit has been scheduled and delivered to Zion Events Place.'
        : 'Your inquiry has been submitted successfully. Our team will contact you soon.',
    paymentProof:
      storedProof && proofAssetId
        ? {
            assetId: proofAssetId,
            fileName: storedProof.originalFilename,
            mimeType: storedProof.mimeType,
            byteSize: storedProof.byteSize,
            checksum: storedProof.checksum,
            url: storedProof.publicUrl,
          }
        : undefined,
    visitorPhoto,
    orchestrationPayload: {
      clientName: fullName,
      clientEmail: email,
      clientPhone: phoneNumber,
      eventInterest,
      packageInterest,
      sourcePage,
      bookingReference: displayReference,
      ...(paymentVerification ? { paymentVerification } : {}),
      ...(visitorPhoto ? { visitorPhoto } : {}),
    },
  };
}

export function inquiryErrorResponse(error: unknown, fallback = 'Unable to process inquiry.') {
  if (error instanceof InquiryError || error instanceof PaymentProofError) {
    return Response.json({ error: error.message }, { status: error.status });
  }

  if (error instanceof SyntaxError) {
    return Response.json({ error: 'The request body is invalid.' }, { status: 400 });
  }

  console.error(fallback, errorMetadata(error));
  return Response.json({ error: fallback }, { status: 500 });
}
