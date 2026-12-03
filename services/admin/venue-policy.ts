import 'server-only';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import type { AdminActor } from '@/lib/admin/access';
import { AdminError } from '@/lib/admin/errors';
import { writeAdminAudit } from './audit';
import { termsData } from '@/config/terms';
import { paymentRules } from '@/lib/admin/domain';

const defaultTerms = termsData
  .map(
    (group) =>
      `${group.category}\n${group.sections.map((s) => `${s.title}\n${s.content.join('\n')}`).join('\n\n')}`,
  )
  .join('\n\n');

export async function readVenuePolicy(tx: Prisma.TransactionClient = prisma) {
  return (
    (await tx.adminPolicy.findUnique({ where: { id: 'venue' } })) ?? {
      id: 'venue',
      reviewed: false,
      paymentRule: 'DEPOSIT_REQUIRED',
      cashInstructions:
        'Pay cash at Zion Events Place after staff approval. Staff must confirm the amount and deadline and issue a receipt.',
      contractTerms: defaultTerms,
      version: 1,
      updatedBy: null,
      updatedAt: null,
    }
  );
}

export async function updateVenuePolicy(raw: unknown, actor: AdminActor) {
  if (actor.role !== 'SUPERADMIN')
    throw new AdminError('Only a super administrator may update venue policy.', 403);
  const input = z
    .object({
      op: z.literal('settings'),
      version: z.number().int(),
      reviewed: z.boolean(),
      paymentRule: z.enum(paymentRules),
      cashInstructions: z.string().trim().min(20).max(3000),
      contractTerms: z.string().trim().min(100).max(30000),
    })
    .strict()
    .parse(raw);
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('zion-admin-policy'))::text`;
    const p = await readVenuePolicy(tx);
    if (p.version !== input.version) throw new AdminError('Policy changed. Reload Settings.', 409);
    const { op: _, version, ...data } = input;
    void _;
    await tx.adminPolicy.upsert({
      where: { id: 'venue' },
      create: {
        id: 'venue',
        ...data,
        version: version + 1,
        updatedBy: actor.id,
      },
      update: { ...data, version: version + 1, updatedBy: actor.id },
    });
    await writeAdminAudit(
      tx,
      actor,
      'Settings',
      `Reviewed venue policy v${version + 1}; cash only; ${input.paymentRule}. Public client settings were not modified.`,
      'SETTINGS_CHANGE',
    );
    return { saved: true };
  });
}
