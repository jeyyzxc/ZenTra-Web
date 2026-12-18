import 'server-only';
import type { AdminActor } from '@/lib/admin/access';
import { prisma } from '@/lib/prisma';
import { readVenuePolicy } from './venue-policy';
import { getAdminPreferences } from '@/lib/admin/preferences';

export async function readAdminNotifications(actor: AdminActor) {
  const [pending, flagged, inquiries, deliveryIssues, p] = await Promise.all([
    prisma.adminBooking.count({
      where: { approval: 'PENDING', reservation: 'REQUESTED', verification: { not: 'FLAGGED' } },
    }),
    prisma.adminBooking.count({ where: { verification: 'FLAGGED', reservation: 'REQUESTED' } }),
    prisma.inquiry.count({ where: { status: { in: ['NEW', 'PENDING_RESPONSE'] } } }),
    prisma.adminOutbox.count({ where: { status: 'REVIEW_REQUIRED' } }),
    readVenuePolicy(),
  ]);
  const { settings } = await getAdminPreferences();
  const preferences = settings.admin.notifications;
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [recentEvents, contractUpdates] = await Promise.all([
    prisma.adminOutbox.groupBy({
      by: ['event'],
      _count: { _all: true },
      where: {
        createdAt: { gte: since },
        event: { in: ['RESERVATION_CONFIRMED', 'CANCEL', 'CASH_RECEIPT', 'RECEIPT_VOIDED'] },
      },
    }),
    preferences.contractUpdates
      ? prisma.auditLog.count({
          where: { module: 'Contracts', timestamp: { gte: since }, source: 'zion-admin' },
        })
      : 0,
  ]);
  const countEvents = (...events: string[]) =>
    recentEvents
      .filter((row) => events.includes(row.event))
      .reduce((sum, row) => sum + row._count._all, 0);
  const confirmations = countEvents('RESERVATION_CONFIRMED'),
    cancellations = countEvents('CANCEL');
  const paymentUpdates = countEvents('CASH_RECEIPT', 'RECEIPT_VOIDED');
  const enabled: Record<string, boolean> = {
    'pending-bookings': preferences.newBookingRequests,
    'new-inquiries': preferences.customerInquiries,
    'flagged-bookings': preferences.systemAlerts,
    'delivery-issues': preferences.systemAlerts,
    'policy-review': preferences.systemAlerts,
    'booking-confirmations': preferences.bookingConfirmations,
    'booking-cancellations': preferences.bookingCancellations,
    'payment-updates': preferences.paymentUpdates,
    'contract-updates': preferences.contractUpdates,
  };
  return {
    notifications: [
      ...(pending
        ? [
            {
              id: 'pending-bookings',
              kind: 'booking' as const,
              title: `${pending} booking ${pending === 1 ? 'request awaits' : 'requests await'} review`,
              message: 'Verify the contact and review the event details.',
              href: '/admin/bookings',
            },
          ]
        : []),
      ...(inquiries
        ? [
            {
              id: 'new-inquiries',
              kind: 'inquiry' as const,
              title: `${inquiries} ${inquiries === 1 ? 'inquiry needs' : 'inquiries need'} a response`,
              message: 'Review the latest event inquiries in your inbox.',
              href: '/admin/inquiries',
            },
          ]
        : []),
      ...(flagged
        ? [
            {
              id: 'flagged-bookings',
              kind: 'warning' as const,
              title: `${flagged} flagged ${flagged === 1 ? 'request needs' : 'requests need'} attention`,
              message: 'Resolve verification concerns before approval.',
              href: '/admin/bookings',
            },
          ]
        : []),
      ...(deliveryIssues
        ? [
            {
              id: 'delivery-issues',
              kind: 'warning' as const,
              title: 'Email delivery needs review',
              message: `${deliveryIssues} ${deliveryIssues === 1 ? 'message needs' : 'messages need'} a delivery check in System logs.`,
              href: '/admin/logs',
            },
          ]
        : []),
      ...(!p.reviewed && actor.role === 'SUPERADMIN'
        ? [
            {
              id: 'policy-review',
              kind: 'policy' as const,
              title: 'Review your venue policy',
              message: 'Review cash instructions and terms to enable confirmations.',
              href: '/admin/settings',
            },
          ]
        : []),
      ...(confirmations
        ? [
            {
              id: 'booking-confirmations',
              kind: 'booking' as const,
              title: `${confirmations} reservation ${confirmations === 1 ? 'confirmation' : 'confirmations'}`,
              message: 'Booking confirmations recorded in the last 24 hours.',
              href: '/admin/bookings',
            },
          ]
        : []),
      ...(cancellations
        ? [
            {
              id: 'booking-cancellations',
              kind: 'booking' as const,
              title: `${cancellations} booking ${cancellations === 1 ? 'cancellation' : 'cancellations'}`,
              message: 'Booking cancellations recorded in the last 24 hours.',
              href: '/admin/bookings',
            },
          ]
        : []),
      ...(paymentUpdates
        ? [
            {
              id: 'payment-updates',
              kind: 'payment' as const,
              title: `${paymentUpdates} payment ${paymentUpdates === 1 ? 'update' : 'updates'}`,
              message: 'Cash receipts and corrections recorded in the last 24 hours.',
              href: '/admin/payments',
            },
          ]
        : []),
      ...(contractUpdates
        ? [
            {
              id: 'contract-updates',
              kind: 'contract' as const,
              title: `${contractUpdates} contract ${contractUpdates === 1 ? 'update' : 'updates'}`,
              message: 'Contract activity recorded in the last 24 hours.',
              href: '/admin/contracts',
            },
          ]
        : []),
    ].filter((notice) => enabled[notice.id] ?? true),
  };
}
