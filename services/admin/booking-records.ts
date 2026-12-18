import 'server-only';
import type { Prisma } from '@prisma/client';
import { AdminError } from '@/lib/admin/errors';
import { readVenuePolicy } from './venue-policy';
import { bookingEmail, paidTotal } from '@/lib/admin/domain';

type Tx = Prisma.TransactionClient;

export async function findBooking(tx: Tx, id: string) {
  const b = await tx.adminBooking.findUnique({
    where: { id },
    include: { payments: true, contracts: { orderBy: { version: 'desc' } } },
  });
  if (!b) throw new AdminError('Booking not found.', 404);
  return b;
}

export async function lockBooking(tx: Tx, id: string, revision: number) {
  await tx.$queryRaw`SELECT id FROM zion_admin_bookings WHERE id = ${id} FOR UPDATE`;
  const b = await findBooking(tx, id);
  if (b.revision !== revision)
    throw new AdminError('This booking changed. Reload it before acting.', 409);
  return b;
}

export async function queueBookingNotice(
  tx: Tx,
  b: Awaited<ReturnType<typeof findBooking>>,
  event: string,
) {
  const p = await readVenuePolicy(tx);
  const email = bookingEmail(b, paidTotal(b.payments), p.cashInstructions, event);
  await tx.adminOutbox.create({
    data: { bookingId: b.id, event, recipient: b.email, ...email },
  });
}
