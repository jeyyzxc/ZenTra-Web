import 'server-only';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import type { AdminActor } from '@/lib/admin/access';
import { AdminError } from '@/lib/admin/errors';
import { writeAdminAudit } from './audit';
import { readVenuePolicy } from './venue-policy';
import { lockBooking, queueBookingNotice } from './booking-records';
import { bookingInput, confirmationError, money, paidTotal } from '@/lib/admin/domain';

const identifier = z.string().min(1).max(100);

const decisionSchema = z
  .object({
    op: z.literal('booking-action'),
    id: identifier,
    revision: z.number().int(),
    action: z.enum([
      'VERIFY',
      'FLAG',
      'APPROVE',
      'REJECT',
      'REVIEW_POLICY',
      'CONFIRM',
      'CANCEL',
      'COMPLETE',
    ]),
    reason: z.string().trim().min(5).max(2000),
  })
  .strict();

const receiptSchema = z
  .object({
    op: z.literal('cash-receipt'),
    id: identifier,
    revision: z.number().int(),
    amountCents: z.number().int().positive().max(2000000000),
    receiptNumber: z.string().trim().min(3).max(80),
    receivedAt: z.iso.datetime(),
    note: z.string().trim().max(1000),
  })
  .strict();

export async function createBookingRequest(raw: unknown, actor: AdminActor) {
  const input = z
    .object({
      op: z.literal('create-booking'),
      booking: bookingInput,
      sourceInquiryId: identifier.optional(),
    })
    .strict()
    .parse(raw);
  const p = await readVenuePolicy();
  if (input.booking.paymentRule !== p.paymentRule)
    throw new AdminError('Use the reviewed venue payment policy. Change it in Settings if needed.');
  return prisma.$transaction(async (tx) => {
    const sourceInquiry = input.sourceInquiryId
      ? await tx.inquiry.findUnique({
          where: { id: input.sourceInquiryId },
          select: { id: true, submittedAt: true },
        })
      : null;
    if (input.sourceInquiryId && !sourceInquiry)
      throw new AdminError('Source inquiry not found.', 404);
    if (sourceInquiry && sourceInquiry.submittedAt > new Date())
      throw new AdminError('A future-dated inquiry cannot be linked to this request.');
    const { startsAt, endsAt, ...fields } = input.booking;
    const b = await tx.adminBooking.create({
      data: {
        ...fields,
        startsAt: new Date(startsAt),
        endsAt: new Date(endsAt),
        reference: `ZION-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`,
        policyVersion: p.version,
        createdBy: actor.id,
        updatedBy: actor.id,
      },
      include: { payments: true, contracts: true },
    });
    await writeAdminAudit(
      tx,
      actor,
      'Bookings',
      `Created staff-entered request ${b.reference}. No date or payment confirmed.`,
      'CREATE',
      { bookingId: b.id, sourceInquiryId: sourceInquiry?.id ?? null },
    );
    await queueBookingNotice(tx, b, 'REQUEST_RECEIVED');
    return { id: b.id };
  });
}

export async function actOnBooking(raw: unknown, actor: AdminActor) {
  const input = decisionSchema.parse(raw);
  return prisma.$transaction(async (tx) => {
    const b = await lockBooking(tx, input.id, input.revision);
    const data: Prisma.AdminBookingUpdateInput = {
      revision: { increment: 1 },
      updatedBy: actor.id,
    };
    if (['CANCELLED', 'COMPLETED'].includes(b.reservation))
      throw new AdminError('This booking is closed. Its history is retained.');
    if (input.action === 'VERIFY' || input.action === 'FLAG') {
      if (b.reservation === 'CONFIRMED')
        throw new AdminError('Cancel the confirmed reservation before changing verification.');
      Object.assign(data, {
        verification: input.action === 'VERIFY' ? 'VERIFIED' : 'FLAGGED',
        verificationNote: input.reason,
        verifiedBy: actor.id,
        verifiedAt: new Date(),
      });
    }
    if (input.action === 'APPROVE' || input.action === 'REJECT') {
      if (b.reservation !== 'REQUESTED')
        throw new AdminError('Only a requested reservation can be reviewed.');
      if (input.action === 'APPROVE' && b.verification !== 'VERIFIED')
        throw new AdminError('Verify the client contact before approval.');
      Object.assign(data, {
        approval: input.action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
        decisionReason: input.reason,
      });
    }
    if (input.action === 'CONFIRM') {
      const p = await readVenuePolicy(tx);
      if (b.policyVersion !== p.version)
        throw new AdminError(
          'The policy changed. Re-review this request under the current venue policy, then approve it again.',
        );
      const error = confirmationError(b, paidTotal(b.payments), p.reviewed);
      if (error) throw new AdminError(error);
      // Transaction-scoped venue lock serializes competing confirmations without holding a network call.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${b.venue}))::text`;
      const conflict = await tx.adminBooking.findFirst({
        where: {
          id: { not: b.id },
          venue: b.venue,
          reservation: 'CONFIRMED',
          startsAt: { lt: b.endsAt },
          endsAt: { gt: b.startsAt },
        },
        select: { reference: true },
      });
      if (conflict) throw new AdminError(`Schedule conflicts with ${conflict.reference}.`, 409);
      data.reservation = 'CONFIRMED';
    }
    if (input.action === 'REVIEW_POLICY') {
      const p = await readVenuePolicy(tx);
      if (!p.reviewed || b.reservation !== 'REQUESTED' || b.verification !== 'VERIFIED')
        throw new AdminError('Review the venue policy and verify this pending request first.');
      if (p.paymentRule === 'DEPOSIT_REQUIRED' && b.depositCents < 1)
        throw new AdminError(
          'A cash reservation fee must be agreed for a deposit-required booking.',
        );
      Object.assign(data, {
        policyVersion: p.version,
        paymentRule: p.paymentRule,
        decisionReason: input.reason,
        approval: 'PENDING',
      });
    }
    if (input.action === 'CANCEL')
      Object.assign(data, {
        reservation: 'CANCELLED',
        decisionReason: input.reason,
      });
    if (input.action === 'COMPLETE') {
      if (b.reservation !== 'CONFIRMED' || b.endsAt > new Date())
        throw new AdminError('Only a confirmed event whose end time has passed can be completed.');
      if (paidTotal(b.payments) < b.totalCents)
        throw new AdminError('Settle the cash balance before completing the event.');
      data.reservation = 'COMPLETED';
    }
    const updated = await tx.adminBooking.update({
      where: { id: b.id },
      data,
      include: { payments: true, contracts: true },
    });
    await writeAdminAudit(
      tx,
      actor,
      'Bookings',
      `${input.action} ${b.reference}: ${input.reason}`,
      input.action === 'APPROVE' ? 'APPROVAL' : input.action === 'REJECT' ? 'REJECTION' : 'UPDATE',
    );
    if (!['VERIFY', 'FLAG'].includes(input.action))
      await queueBookingNotice(
        tx,
        updated,
        input.action === 'APPROVE'
          ? 'REQUEST_APPROVED'
          : input.action === 'CONFIRM'
            ? 'RESERVATION_CONFIRMED'
            : input.action,
      );
    return { id: b.id };
  });
}

export async function recordCashReceipt(raw: unknown, actor: AdminActor) {
  const input = receiptSchema.parse(raw);
  if (Date.parse(input.receivedAt) > Date.now())
    throw new AdminError('Cash receipt time cannot be in the future.');
  return prisma.$transaction(async (tx) => {
    const b = await lockBooking(tx, input.id, input.revision);
    if (b.approval !== 'APPROVED' || ['CANCELLED', 'COMPLETED'].includes(b.reservation))
      throw new AdminError('Cash can only be recorded for an approved, open booking.');
    if (paidTotal(b.payments) + input.amountCents > b.totalCents)
      throw new AdminError('Receipt exceeds the outstanding contract balance.');
    await tx.adminCashPayment.create({
      data: {
        bookingId: b.id,
        amountCents: input.amountCents,
        receiptNumber: input.receiptNumber,
        receivedAt: new Date(input.receivedAt),
        recordedBy: actor.id,
        note: input.note,
      },
    });
    const updated = await tx.adminBooking.update({
      where: { id: b.id },
      data: { revision: { increment: 1 }, updatedBy: actor.id },
      include: { payments: true, contracts: true },
    });
    await writeAdminAudit(
      tx,
      actor,
      'Payments',
      `Recorded CASH ${money(input.amountCents)} for ${b.reference}; receipt ${input.receiptNumber}.`,
      'CREATE',
    );
    await queueBookingNotice(tx, updated, 'CASH_RECEIPT');
    return { id: b.id };
  });
}

export async function voidCashReceipt(raw: unknown, actor: AdminActor) {
  if (actor.role !== 'SUPERADMIN')
    throw new AdminError('Only a super administrator may void cash receipts.', 403);
  const input = z
    .object({
      op: z.literal('void-receipt'),
      id: identifier,
      paymentId: identifier,
      revision: z.number().int(),
      reason: z.string().trim().min(5).max(1000),
    })
    .strict()
    .parse(raw);
  return prisma.$transaction(async (tx) => {
    const b = await lockBooking(tx, input.id, input.revision);
    const payment = b.payments.find((p) => p.id === input.paymentId && !p.voidedAt);
    if (!payment) throw new AdminError('Receipt not found or already voided.', 404);
    if (b.reservation === 'COMPLETED')
      throw new AdminError('Completed event receipts cannot be voided here.');
    const error = confirmationError(
      { ...b, reservation: 'REQUESTED' },
      paidTotal(b.payments) - payment.amountCents,
      true,
    );
    if (b.reservation === 'CONFIRMED' && error)
      throw new AdminError('Cancel the reservation before voiding cash needed to secure it.');
    await tx.adminCashPayment.update({
      where: { id: payment.id },
      data: {
        voidedAt: new Date(),
        voidedBy: actor.id,
        voidReason: input.reason,
      },
    });
    const updated = await tx.adminBooking.update({
      where: { id: b.id },
      data: { revision: { increment: 1 }, updatedBy: actor.id },
      include: { payments: true, contracts: true },
    });
    await writeAdminAudit(
      tx,
      actor,
      'Payments',
      `Voided receipt ${payment.receiptNumber} for ${b.reference}: ${input.reason}. History retained.`,
    );
    await queueBookingNotice(tx, updated, 'RECEIPT_VOIDED');
    return { id: b.id };
  });
}
