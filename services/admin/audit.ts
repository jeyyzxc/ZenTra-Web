import 'server-only';
import type { Prisma } from '@prisma/client';
import type { AdminActor } from '@/lib/admin/access';

export async function writeAdminAudit(
  tx: Prisma.TransactionClient,
  actor: AdminActor,
  module: string,
  description: string,
  action:
    | 'CREATE'
    | 'UPDATE'
    | 'APPROVAL'
    | 'REJECTION'
    | 'SETTINGS_CHANGE'
    | 'PROFILE_UPDATE'
    | 'PASSWORD_CHANGE' = 'UPDATE',
  metadata?: Prisma.InputJsonObject,
) {
  await tx.auditLog.create({
    data: {
      userId: actor.id,
      userName: actor.fullName || actor.username,
      userRole: actor.role,
      action,
      module,
      description,
      status: 'SUCCESS',
      source: 'zion-admin',
      ...(metadata ? { metadata } : {}),
    },
  });
}
