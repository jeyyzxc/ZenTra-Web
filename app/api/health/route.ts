import { prisma } from '@/lib/prisma';
import { requireOutboundWebhookUrl } from '@/lib/email-delivery';
import { privateBucket } from '@/lib/private-storage';
import { readOrchestrationSettings } from '@/services/orchestration/developer-settings';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function safeWebhookHost(value: string | undefined) {
  if (!value?.trim()) return null;

  try {
    return requireOutboundWebhookUrl(value, 'Inquiry webhook');
  } catch {
    return null;
  }
}

export async function GET() {
  let database = false;
  let databaseError = false;

  try {
    const result = await prisma.$queryRaw<Array<{ database: boolean }>>`
      SELECT (count(*) = 12
        AND bool_and(has_table_privilege(c.oid, 'SELECT'))
        AND (NOT ${process.env.VERCEL === '1'} OR bool_and(c.relrowsecurity AND NOT EXISTS (
          SELECT FROM pg_roles AS r WHERE r.rolname IN ('anon','authenticated')
          AND has_table_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,DELETE')
        )))
      ) AS "database"
      FROM pg_class AS c
      JOIN pg_namespace AS n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind='r' AND c.relname IN (
        'users','sessions','inquiries','packages','package_versions','media_assets','testimonies',
        'system_settings','zion_admin_bookings','zion_admin_cash_payments','zion_admin_contracts',
        'zion_receptionist_conversations'
      )
    `;
    database = result[0]?.database === true;
    if (database && process.env.VERCEL === '1')
      await Promise.all([privateBucket('payment-proofs'), privateBucket('testimony-photos')]);
  } catch {
    databaseError = true;
  }

  let notificationsEnabled = false;
  try {
    notificationsEnabled = (await readOrchestrationSettings()).value.inquiryEnabled;
  } catch {
    databaseError = true;
  }
  const webhookUrl = process.env.N8N_INQUIRY_WEBHOOK_URL;
  const configurationIssues = notificationsEnabled
    ? [
        !webhookUrl?.trim() ? 'N8N_INQUIRY_WEBHOOK_URL is missing.' : null,
        !process.env.N8N_WEBHOOK_SECRET?.trim() ? 'N8N_WEBHOOK_SECRET is missing.' : null,
        webhookUrl?.trim() && !safeWebhookHost(webhookUrl)
          ? 'N8N_INQUIRY_WEBHOOK_URL is invalid.'
          : null,
      ].filter((issue): issue is string => Boolean(issue))
    : [];
  const inquiryNotificationsReady = !notificationsEnabled || configurationIssues.length === 0;
  const ready = !databaseError && database && inquiryNotificationsReady;

  return Response.json(
    {
      status: ready ? 'ok' : 'degraded',
      service: 'zion-client',
      ready,
      // Detailed diagnostics are available only in the authenticated developer panel.
      checkedAt: new Date().toISOString(),
    },
    {
      status: ready ? 200 : 503,
      headers: { 'cache-control': 'no-store, max-age=0' },
    },
  );
}
