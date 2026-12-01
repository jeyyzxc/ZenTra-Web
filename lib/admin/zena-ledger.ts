import 'server-only';
import { prisma } from '@/lib/prisma';
import type { ZenaPulseSummary } from './zena-types';

type BookingCounts = Pick<
  ZenaPulseSummary,
  | 'totalBookings'
  | 'pendingApproval'
  | 'unverifiedCount'
  | 'flaggedCount'
  | 'confirmedUpcoming'
  | 'unpaidOrPartialCount'
  | 'contractsNeedingAction'
> & {
  reviewQueueCount: number;
  outstandingCents: bigint;
};

export async function readZentiBookingCounts(now: Date): Promise<BookingCounts> {
  const [counts] = await prisma.$queryRaw<BookingCounts[]>`
    WITH receipts AS (
      SELECT "bookingId", SUM("amountCents") AS paid
      FROM zion_admin_cash_payments
      WHERE "voidedAt" IS NULL
      GROUP BY "bookingId"
    ), ledger AS (
      SELECT
        b.*,
        b.reservation NOT IN ('CANCELLED', 'COMPLETED') AS is_open,
        GREATEST(b."totalCents" - COALESCE(r.paid, 0), 0) AS balance,
        c.status AS contract_status,
        c."bookingRevision" AS contract_revision
      FROM zion_admin_bookings b
      LEFT JOIN receipts r ON r."bookingId" = b.id
      LEFT JOIN LATERAL (
        SELECT status, "bookingRevision"
        FROM zion_admin_contracts c
        WHERE c."bookingId" = b.id
        ORDER BY version DESC LIMIT 1
      ) c ON b.approval = 'APPROVED' AND b.verification = 'VERIFIED'
        AND b.reservation NOT IN ('CANCELLED', 'COMPLETED')
    )
    SELECT
      COUNT(*)::int AS "totalBookings",
      (COUNT(*) FILTER (WHERE reservation = 'REQUESTED' AND approval <> 'REJECTED'))::int AS "reviewQueueCount",
      (COUNT(*) FILTER (WHERE reservation = 'REQUESTED' AND approval = 'PENDING'))::int AS "pendingApproval",
      (COUNT(*) FILTER (WHERE reservation = 'REQUESTED' AND verification = 'UNREVIEWED'))::int AS "unverifiedCount",
      (COUNT(*) FILTER (WHERE is_open AND verification = 'FLAGGED'))::int AS "flaggedCount",
      (COUNT(*) FILTER (WHERE reservation = 'CONFIRMED'
        AND "startsAt" >= (${now.toISOString()}::timestamptz AT TIME ZONE 'UTC')))::int AS "confirmedUpcoming",
      (COUNT(*) FILTER (WHERE is_open AND approval = 'APPROVED' AND balance > 0))::int AS "unpaidOrPartialCount",
      COALESCE(SUM(balance) FILTER (WHERE is_open AND approval = 'APPROVED'), 0)::bigint AS "outstandingCents",
      (COUNT(*) FILTER (WHERE is_open AND approval = 'APPROVED' AND verification = 'VERIFIED'
        AND (contract_status IS DISTINCT FROM 'SIGNED' OR contract_revision IS DISTINCT FROM revision)))::int
        AS "contractsNeedingAction"
    FROM ledger
  `;
  return counts;
}
