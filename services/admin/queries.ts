import 'server-only';
import { type Prisma, TestimonyStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import type { AdminActor } from '@/lib/admin/access';
import { AdminError } from '@/lib/admin/errors';
import { readVenuePolicy } from './venue-policy';
import { getAdminPreferences } from '@/lib/admin/preferences';
import { readCatalog } from '@/lib/admin/catalog';
import { readDashboardInsights } from '@/lib/admin/dashboard';
import { readDashboardKpis } from '@/lib/admin/dashboard-kpis';
import { readAnalyticsReport } from '@/lib/admin/analytics';
import { parseRedFlagReasons } from '@/lib/testimony-service';
import { findBooking } from './booking-records';
import { readAdminNotifications } from './notification-queries';

export async function adminRead(section: string, params: URLSearchParams, actor: AdminActor) {
  if (section === 'services') return readCatalog(params, actor);
  if (section === 'preferences')
    return { ...(await getAdminPreferences()), canEdit: actor.role === 'SUPERADMIN' };
  if (section === 'notifications') return readAdminNotifications(actor);
  if (section === 'profile') return { user: actor };
  if (section === 'inquiries') {
    const page = Math.max(1, Math.min(10000, Math.trunc(Number(params.get('page'))) || 1));
    const [inquiries, total] = await Promise.all([
      prisma.inquiry.findMany({
        orderBy: [{ submittedAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * 50,
        take: 50,
        select: {
          id: true,
          inquiryReference: true,
          fullName: true,
          email: true,
          phoneNumber: true,
          eventInterest: true,
          packageInterest: true,
          requestedEventDate: true,
          message: true,
          status: true,
          submittedAt: true,
        },
      }),
      prisma.inquiry.count(),
    ]);
    return { inquiries, total, page };
  }
  if (section === 'analytics') {
    const [totalBookings, reservations, eventTypes, receipts, inquiryCount, analyticsReport] =
      await Promise.all([
        prisma.adminBooking.count(),
        prisma.adminBooking.groupBy({
          by: ['reservation'],
          _count: { _all: true },
          orderBy: { reservation: 'asc' },
        }),
        prisma.adminBooking.groupBy({
          by: ['eventType'],
          _count: { _all: true },
          orderBy: { _count: { eventType: 'desc' } },
          take: 10,
        }),
        prisma.adminCashPayment.aggregate({
          _sum: { amountCents: true },
          where: { voidedAt: null },
        }),
        prisma.inquiry.count(),
        readAnalyticsReport(params),
      ]);
    return {
      analyticsReport,
      analytics: {
        totalBookings,
        inquiryCount,
        cashCents: receipts._sum.amountCents ?? 0,
        reservations: reservations.map((row) => ({
          label: row.reservation,
          count: row._count._all,
        })),
        eventTypes: eventTypes.map((row) => ({ label: row.eventType, count: row._count._all })),
      },
    };
  }
  if (section === 'team') {
    const page = Math.max(1, Math.min(10000, Math.trunc(Number(params.get('page'))) || 1));
    const where: Prisma.UserWhereInput = { role: { in: ['ADMIN', 'SUPERADMIN'] } };
    const [team, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { username: 'asc' },
        skip: (page - 1) * 50,
        take: 50,
        select: { id: true, fullName: true, username: true, email: true, role: true, status: true },
      }),
      prisma.user.count({ where }),
    ]);
    return { team, total, page };
  }
  if (section === 'settings')
    return {
      policy: await readVenuePolicy(),
      canEdit: actor.role === 'SUPERADMIN',
      notificationConfigured: Boolean(
        process.env.ADMIN_RESEND_API_KEY && process.env.ADMIN_MAIL_FROM,
      ),
      timezone: 'Asia/Manila',
    };
  if (section === 'dashboard') {
    const [
      pending,
      confirmed,
      flagged,
      receipts,
      upcoming,
      outbox,
      inquiries,
      heldTestimonies,
      p,
      dashboardInsights,
      dashboardKpis,
    ] = await Promise.all([
      prisma.adminBooking.count({
        where: { approval: 'PENDING', reservation: 'REQUESTED' },
      }),
      prisma.adminBooking.count({
        where: { reservation: 'CONFIRMED', endsAt: { gte: new Date() } },
      }),
      prisma.adminBooking.count({
        where: { verification: 'FLAGGED', reservation: 'REQUESTED' },
      }),
      prisma.adminCashPayment.aggregate({
        _sum: { amountCents: true },
        where: { voidedAt: null },
      }),
      prisma.adminBooking.findMany({
        where: { reservation: 'CONFIRMED', endsAt: { gte: new Date() } },
        orderBy: { startsAt: 'asc' },
        take: 5,
      }),
      prisma.adminOutbox.groupBy({ by: ['status'], _count: true }),
      prisma.inquiry.findMany({
        where: { status: { in: ['NEW', 'PENDING_RESPONSE'] } },
        orderBy: { submittedAt: 'desc' },
        take: 5,
        select: {
          id: true,
          inquiryReference: true,
          fullName: true,
          eventInterest: true,
          requestedEventDate: true,
        },
      }),
      prisma.testimony.findMany({
        where: {
          status: { in: [TestimonyStatus.FLAGGED, TestimonyStatus.PENDING_REVIEW] },
          deletedAt: null,
        },
        orderBy: { submittedAt: 'desc' },
        take: 25,
        select: {
          id: true,
          clientName: true,
          nickname: true,
          eventType: true,
          eventDate: true,
          overallRating: true,
          comment: true,
          photoUrl: true,
          status: true,
          hiddenBy: true,
          submittedAt: true,
        },
      }),
      readVenuePolicy(),
      readDashboardInsights(),
      readDashboardKpis(),
    ]);
    return {
      pending,
      confirmed,
      flagged,
      cashCents: receipts._sum.amountCents ?? 0,
      upcoming,
      outbox,
      inquiries,
      heldTestimonies: heldTestimonies.map((item) => ({
        id: item.id,
        clientName: item.nickname || item.clientName,
        eventType: item.eventType,
        eventDate: item.eventDate.toISOString(),
        overallRating: item.overallRating,
        comment: item.comment,
        photoUrl: item.photoUrl,
        status: item.status,
        flagReasons: parseRedFlagReasons(item.hiddenBy),
        submittedAt: item.submittedAt.toISOString(),
      })),
      policyReviewed: p.reviewed,
      dashboardInsights,
      dashboardKpis,
      notificationConfigured: Boolean(
        process.env.ADMIN_RESEND_API_KEY && process.env.ADMIN_MAIL_FROM,
      ),
    };
  }
  if (section === 'logs') {
    const q = (params.get('q') ?? '').slice(0, 100);
    const moduleFilter = params.get('module');
    const where: Prisma.AuditLogWhereInput = {
      ...(moduleFilter ? { module: moduleFilter } : {}),
      ...(q ? { description: { contains: q, mode: 'insensitive' } } : {}),
    };
    const page = Math.max(1, Math.min(10000, Number(params.get('page')) || 1));
    const [logs, total, outbox, workflows] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        skip: (page - 1) * 50,
        take: 50,
        select: {
          id: true,
          timestamp: true,
          userName: true,
          userRole: true,
          action: true,
          module: true,
          description: true,
          status: true,
        },
      }),
      prisma.auditLog.count({ where }),
      prisma.adminOutbox.findMany({
        orderBy: { createdAt: 'desc' },
        take: 30,
        select: {
          id: true,
          event: true,
          subject: true,
          body: true,
          status: true,
          attempts: true,
          lastError: true,
          createdAt: true,
          sentAt: true,
        },
      }),
      prisma.n8nWorkflowLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          workflowName: true,
          status: true,
          createdAt: true,
          completedAt: true,
        },
      }),
    ]);
    return { logs, total, page, outbox, workflows };
  }
  if (['bookings', 'calendar', 'payments', 'contracts'].includes(section)) {
    if (params.get('id')) return { booking: await findBooking(prisma, params.get('id')!) };
    if (params.get('inquiry')) {
      const inquiry = await prisma.inquiry.findUnique({
        where: { id: params.get('inquiry')! },
        select: {
          id: true,
          fullName: true,
          email: true,
          phoneNumber: true,
          eventInterest: true,
          packageInterest: true,
          requestedEventDate: true,
          message: true,
          inquiryReference: true,
        },
      });
      if (!inquiry) throw new AdminError('Inquiry not found.', 404);
      return { inquiry };
    }
    const q = (params.get('q') ?? '').slice(0, 100);
    const where: Prisma.AdminBookingWhereInput = {};
    if (q)
      where.OR = ['reference', 'clientName', 'email', 'eventType', 'packageName'].map((key) => ({
        [key]: { contains: q, mode: 'insensitive' },
      }));
    for (const key of ['approval', 'reservation', 'verification', 'eventType'] as const) {
      const v = params.get(key);
      if (v) where[key] = v;
    }
    const from = params.get('from'),
      to = params.get('to');
    if (from || to) {
      if (
        (from && !z.iso.date().safeParse(from).success) ||
        (to && !z.iso.date().safeParse(to).success)
      )
        throw new AdminError('Invalid date filter.');
      if (from && to && from > to)
        throw new AdminError('The start date must be on or before the end date.');
      where.AND = [
        ...(from ? [{ endsAt: { gte: new Date(`${from}T00:00:00+08:00`) } }] : []),
        ...(to ? [{ startsAt: { lte: new Date(`${to}T23:59:59+08:00`) } }] : []),
      ];
    }
    const page = Math.max(1, Math.min(10000, Number(params.get('page')) || 1));
    const [bookings, total] = await Promise.all([
      prisma.adminBooking.findMany({
        where,
        include: {
          payments: true,
          contracts: { orderBy: { version: 'desc' } },
        },
        orderBy: section === 'calendar' ? { startsAt: 'asc' } : { createdAt: 'desc' },
        take: 50,
        skip: (page - 1) * 50,
      }),
      prisma.adminBooking.count({ where }),
    ]);
    return { bookings, total, page, policy: await readVenuePolicy() };
  }
  throw new AdminError('Unknown admin module.', 404);
}
