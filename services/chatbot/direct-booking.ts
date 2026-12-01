import 'server-only';

import { randomUUID } from 'node:crypto';
import { InquiryPriority, NotificationPriority, NotificationType, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { checkOcularVisitSlotCapacity } from '@/lib/ocular-visit-slots';
import type { ReceptionistConversation } from '@/lib/chatbot/conversation';
import { formatReadableIsoDate } from '@/lib/chatbot/concierge-enhancements';
import type {
  DirectBookingPricing,
  ParsedSiteVisitSubmission,
} from '@/lib/chatbot/direct-booking-flow';
import { normalizeConciergeEventType, normalizeConciergePackage } from '@/lib/chatbot/inquiry-flow';
import type { PublicSystemSettings } from '@/lib/system-settings-types';

export type PersistDirectBookingResult =
  | {
      ok: true;
      bookingReference: string;
      inquiryReference: string;
      savedToBookingSystem: boolean;
    }
  | {
      ok: false;
      conflict?: boolean;
      error: string;
    };

export async function persistDirectEventBooking(input: {
  state: ReceptionistConversation;
  turnId: string;
  paymentMethod: string;
  paymentModeLabel?: string;
  paymentSenderName?: string;
  paymentReferenceNumber?: string;
  proofFileName?: string;
  proofUrl?: string;
  facebookAccount?: string;
  eventTheme?: string;
  budgetRange?: string;
  addOns?: string[];
  venueCartCount?: number;
  notes: string;
  pricing: DirectBookingPricing;
  settings: PublicSystemSettings;
  now?: Date;
}): Promise<PersistDirectBookingResult> {
  if (input.settings.client.maintenanceMode || !input.settings.client.inquirySubmissionsEnabled) {
    return {
      ok: false,
      error:
        'Direct booking submissions are temporarily paused. Please reach our coordinators directly.',
    };
  }

  const targetDate = input.state.booking.dates[0] ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
    return { ok: false, error: 'Please choose a valid event date before confirming your booking.' };
  }

  const eventType = normalizeConciergeEventType(input.state.booking.eventType);
  const packageName = normalizeConciergePackage(input.state.booking.packageName, eventType);
  const guests = input.state.booking.guests ?? 100;
  const fullName = input.state.client.name.trim();
  const email = input.state.client.email.trim().toLowerCase();
  const phone = input.state.client.phone.trim();
  const now = input.now ?? new Date();
  const dateStamp = now.toISOString().slice(0, 10).replaceAll('-', '');

  const dayStart = new Date(`${targetDate}T00:00:00+08:00`);
  const dayEnd = new Date(`${targetDate}T23:59:59+08:00`);
  const startsAt = new Date(`${targetDate}T08:00:00+08:00`);
  const endsAt = new Date(`${targetDate}T22:00:00+08:00`);

  try {
    // Prevent double-booking on confirmed exclusive event dates
    const [existingAdminBooking, existingEvent] = await Promise.all([
      prisma.adminBooking
        .findFirst({
          where: {
            reservation: 'CONFIRMED',
            startsAt: { gte: dayStart, lte: dayEnd },
          },
          select: { id: true },
        })
        .catch(() => null),
      prisma.event
        .findFirst({
          where: {
            status: 'CONFIRMED',
            date: { gte: dayStart, lte: dayEnd },
          },
          select: { id: true },
        })
        .catch(() => null),
    ]);

    if (existingAdminBooking || existingEvent) {
      return {
        ok: false,
        conflict: true,
        error: `${formatReadableIsoDate(targetDate)} was just confirmed for another exclusive celebration. Please pick another open date on our calendar.`,
      };
    }

    const policyRow = await prisma.adminPolicy
      .findUnique({ where: { id: 'venue' } })
      .catch(() => null);
    const paymentRule = policyRow?.paymentRule ?? 'DEPOSIT_REQUIRED';
    const policyVersion = policyRow?.version ?? 1;

    const code = randomUUID().slice(0, 6).toUpperCase();
    const bookingReference = `ZION-BK-${dateStamp}-${code}`;
    const inquiryReference = `INQ-${dateStamp}-${code}`;

    const summaryNotes = [
      `Direct Event Booking submitted via Zeni Virtual Concierge`,
      `Booking Reference: ${bookingReference}`,
      `Event Type: ${eventType}`,
      input.eventTheme ? `Event Theme: ${input.eventTheme}` : null,
      `Selected Package: ${packageName}`,
      `Estimated Guests: ${guests} pax`,
      `Event Date: ${formatReadableIsoDate(targetDate)}`,
      input.budgetRange ? `Target Budget Range: ${input.budgetRange}` : null,
      input.venueCartCount && input.venueCartCount > 0
        ? `Outside Food / Mobile Carts: ${input.venueCartCount} cart(s)`
        : null,
      input.addOns && input.addOns.length > 0
        ? `Selected Add-Ons: ${input.addOns.join(', ')}`
        : null,
      `Venue Access: ${input.pricing.venue}`,
      `Estimated Total: ${input.pricing.estimatedTotalLabel}`,
      `Downpayment / Reservation Fee: ${input.pricing.downpaymentLabel}`,
      `Remaining Balance: ${input.pricing.remainingBalanceLabel}`,
      `Payment Channel: ${input.paymentModeLabel ? `${input.paymentMethod} (${input.paymentModeLabel})` : input.paymentMethod}`,
      input.paymentSenderName ? `Sender / Payer Name: ${input.paymentSenderName}` : null,
      input.paymentReferenceNumber
        ? `Payment Reference No.: ${input.paymentReferenceNumber}`
        : null,
      input.proofFileName ? `Payment Proof Screenshot: ${input.proofFileName}` : null,
      input.proofUrl ? `Payment Proof URL: ${input.proofUrl}` : null,
      input.facebookAccount ? `Facebook Account: ${input.facebookAccount}` : null,
      input.notes ? `Client Theme / Notes: ${input.notes}` : null,
      'Status: Pending coordinator verification and reservation payment confirmation.',
    ]
      .filter(Boolean)
      .join('\n')
      .slice(0, 3000);

    await prisma.$transaction(async (tx) => {
      const createdBooking = await tx.adminBooking.create({
        data: {
          reference: bookingReference,
          clientName: fullName.slice(0, 180),
          email: email.slice(0, 255),
          phone: phone.slice(0, 40),
          eventType: eventType.slice(0, 100),
          packageName: packageName.slice(0, 180),
          venue: input.pricing.venue.slice(0, 100),
          startsAt,
          endsAt,
          guests,
          totalCents: Math.max(0, Math.round(input.pricing.estimatedTotal * 100)),
          depositCents: Math.max(0, Math.round(input.pricing.downpaymentAmount * 100)),
          paymentRule,
          approval: 'PENDING',
          reservation: 'REQUESTED',
          verification: 'UNREVIEWED',
          notes: summaryNotes,
          policyVersion,
          createdBy: 'zeni_direct_booking',
          updatedBy: 'zeni_direct_booking',
        },
        select: { id: true },
      });

      const createdInquiry = await tx.inquiry.create({
        data: {
          inquiryReference,
          fullName: fullName.slice(0, 180),
          phoneNumber: phone.slice(0, 40),
          email: email.slice(0, 255),
          message: summaryNotes,
          eventInterest: eventType.slice(0, 180),
          packageInterest: packageName.slice(0, 255),
          requestedEventDate: startsAt,
          sourcePage: 'zeni_direct_booking',
          priority: InquiryPriority.HIGH,
        },
        select: { id: true },
      });

      await tx.inquiryActivity.create({
        data: {
          inquiryId: createdInquiry.id,
          action: 'direct_booking_submitted',
          description: `Direct event booking ${bookingReference} submitted via Zeni (${eventType} · ${packageName}, ${guests} pax on ${targetDate}).`,
          performedBy: fullName.slice(0, 180),
        },
      });

      await tx.notification.create({
        data: {
          title: 'New Direct Event Booking via Zeni',
          message: `${fullName} submitted a direct booking (${bookingReference}) for ${eventType} · ${packageName} on ${formatReadableIsoDate(targetDate)}.`,
          type: NotificationType.INQUIRY,
          priority: NotificationPriority.HIGH,
          relatedModule: 'bookings',
          relatedRecordId: createdBooking.id,
          source: 'zeni_direct_booking',
        },
      });
    });

    return {
      ok: true,
      bookingReference,
      inquiryReference,
      savedToBookingSystem: true,
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return {
        ok: false,
        error:
          'A booking reference collision occurred. Please tap Confirm Event Booking once more.',
      };
    }
    console.error('[zeni-direct-booking] Persistence error:', error);
    return {
      ok: false,
      error:
        'We could not record your direct booking right now due to a temporary server issue. Please try again in a moment or use our Book Now page.',
    };
  }
}

export async function persistStandaloneSiteVisit(input: {
  submission: ParsedSiteVisitSubmission;
  settings: PublicSystemSettings;
  existingReference?: string;
  now?: Date;
}): Promise<
  | { ok: true; visitReference: string; savedToRegistry: boolean; sharedSlot?: boolean }
  | { ok: false; slotFull?: boolean; error: string }
> {
  if (input.settings.client.maintenanceMode || !input.settings.client.inquirySubmissionsEnabled) {
    return {
      ok: false,
      error:
        'Ocular visit scheduling is temporarily paused. Please reach our coordinators directly.',
    };
  }

  const now = input.now ?? new Date();
  const dateStamp = now.toISOString().slice(0, 10).replaceAll('-', '');
  const requestedExistingRef = input.existingReference?.trim().slice(0, 80) || '';
  const visitReadable = formatReadableIsoDate(input.submission.date);
  const visitDateObj = new Date(`${input.submission.date}T10:00:00+08:00`);

  try {
    const existingRecord = requestedExistingRef
      ? await prisma.inquiry
          .findUnique({
            where: { inquiryReference: requestedExistingRef },
            select: {
              id: true,
              inquiryReference: true,
              requestedEventDate: true,
              preferredContactTime: true,
            },
          })
          .catch(() => null)
      : null;

    const visitReference =
      existingRecord?.inquiryReference ||
      `ZION-VST-${dateStamp}-${randomUUID().slice(0, 6).toUpperCase()}`;

    const sameExistingSlot = Boolean(
      existingRecord &&
      existingRecord.requestedEventDate &&
      existingRecord.requestedEventDate.toISOString().slice(0, 10) === input.submission.date &&
      (existingRecord.preferredContactTime ?? '').trim() === input.submission.timeSlot,
    );

    let sharedSlot = false;
    if (!sameExistingSlot) {
      const capacity = await checkOcularVisitSlotCapacity({
        isoDate: input.submission.date,
        timeSlot: input.submission.timeSlot,
        now,
      });
      if (!capacity.ok) {
        return {
          ok: false,
          slotFull: capacity.status === 409,
          error: capacity.reason,
        };
      }
      sharedSlot = capacity.isSharedWithAnotherClient;
    }

    const detailsMessage = [
      `Ocular Visit Appointment scheduled via Zeni Virtual Concierge`,
      `Reference: ${visitReference}`,
      `Mode: ${input.submission.purpose === 'visit_and_inquiry' ? 'Ocular Visit First + Event Inquiry' : 'Standalone Ocular Visit'}`,
      `Ocular Visit Date: ${visitReadable} (${input.submission.date})`,
      `Preferred Time Slot: ${input.submission.timeSlot}`,
      sharedSlot ? `Slot Sharing: Shared 1-hour slot (2 of 2 clients · 30 minutes each)` : null,
      input.submission.facebookAccount ? `Facebook: ${input.submission.facebookAccount}` : null,
      input.submission.visitorPhotoFileName
        ? `Visitor ID Photo: ${input.submission.visitorPhotoFileName}`
        : null,
      input.submission.visitorPhotoUrl ? `Photo URL: ${input.submission.visitorPhotoUrl}` : null,
      `Included Tour: ${input.submission.spaces}`,
      input.submission.notes ? `Visitor Notes: ${input.submission.notes}` : null,
    ]
      .filter(Boolean)
      .join('\n')
      .slice(0, 3000);

    await prisma.$transaction(async (tx) => {
      if (!sameExistingSlot) {
        const txCapacity = await checkOcularVisitSlotCapacity(
          {
            isoDate: input.submission.date,
            timeSlot: input.submission.timeSlot,
            now,
          },
          tx,
        );
        if (!txCapacity.ok) {
          throw new Error(`OCULAR_SLOT_FULL:${txCapacity.reason}`);
        }
      }

      if (existingRecord) {
        await tx.inquiry.update({
          where: { id: existingRecord.id },
          data: {
            fullName: input.submission.name.slice(0, 180),
            phoneNumber: input.submission.phone.slice(0, 40),
            email: input.submission.email.slice(0, 255),
            preferredContactTime: input.submission.timeSlot.slice(0, 100),
            message: detailsMessage,
            requestedEventDate: visitDateObj,
          },
        });

        await tx.inquiryActivity.create({
          data: {
            inquiryId: existingRecord.id,
            action: 'site_visit_updated',
            description: `Ocular visit ${visitReference} updated via Zeni to ${visitReadable} at ${input.submission.timeSlot}.`,
            performedBy: input.submission.name.slice(0, 180),
          },
        });
        return;
      }

      const created = await tx.inquiry.create({
        data: {
          inquiryReference: visitReference,
          fullName: input.submission.name.slice(0, 180),
          phoneNumber: input.submission.phone.slice(0, 40),
          email: input.submission.email.slice(0, 255),
          preferredContactTime: input.submission.timeSlot.slice(0, 100),
          message: detailsMessage,
          eventInterest: 'Ocular Visit',
          packageInterest: input.submission.spaces.slice(0, 255),
          requestedEventDate: visitDateObj,
          sourcePage: 'zeni_site_visit',
          priority: InquiryPriority.NORMAL,
        },
        select: { id: true },
      });

      await tx.inquiryActivity.create({
        data: {
          inquiryId: created.id,
          action: 'site_visit_scheduled',
          description: `Ocular visit ${visitReference} arranged via Zeni for ${visitReadable} at ${input.submission.timeSlot} (${input.submission.spaces}).`,
          performedBy: input.submission.name.slice(0, 180),
        },
      });

      await tx.notification.create({
        data: {
          title: 'New Ocular Visit Scheduled via Zeni',
          message: `${input.submission.name} arranged an ocular visit (${visitReference}) for ${visitReadable} at ${input.submission.timeSlot}.`,
          type: NotificationType.INQUIRY,
          priority: NotificationPriority.MEDIUM,
          relatedModule: 'inquiries',
          relatedRecordId: created.id,
          source: 'zeni_site_visit',
        },
      });
    });

    return {
      ok: true,
      visitReference,
      savedToRegistry: true,
      sharedSlot,
    };
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('OCULAR_SLOT_FULL:')) {
      return {
        ok: false,
        slotFull: true,
        error: error.message.slice('OCULAR_SLOT_FULL:'.length),
      };
    }
    console.error('[zeni-site-visit] Persistence error:', error);
    const fallbackRef =
      requestedExistingRef || `ZION-VST-${dateStamp}-${randomUUID().slice(0, 6).toUpperCase()}`;
    return { ok: true, visitReference: fallbackRef, savedToRegistry: false };
  }
}
