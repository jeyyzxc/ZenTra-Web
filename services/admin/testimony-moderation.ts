import 'server-only';
import { TestimonyStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import type { AdminActor } from '@/lib/admin/access';
import { AdminError } from '@/lib/admin/errors';
import { writeAdminAudit } from './audit';
import { deleteTestimonyPhoto } from '@/lib/testimony-photo-storage';

const identifier = z.string().min(1).max(100);

export async function moderateTestimony(raw: unknown, actor: AdminActor) {
  const input = z
    .object({
      op: z.literal('testimony-action'),
      id: identifier,
      action: z.enum(['ALLOW', 'DELETE']),
    })
    .strict()
    .parse(raw);

  const existing = await prisma.testimony.findUnique({
    where: { id: input.id },
    select: {
      id: true,
      clientName: true,
      nickname: true,
      eventType: true,
      photoPath: true,
      deletedAt: true,
    },
  });
  if (!existing || existing.deletedAt) {
    throw new AdminError('Held testimony not found.', 404);
  }

  const actorName = actor.fullName || actor.username;
  const now = new Date();
  const displayName = existing.nickname || existing.clientName;

  if (input.action === 'ALLOW') {
    await prisma.$transaction(async (tx) => {
      await tx.testimony.update({
        where: { id: existing.id },
        data: {
          status: TestimonyStatus.APPROVED,
          isPublic: true,
          approvedBy: actorName,
          approvedAt: now,
          hiddenBy: null,
          hiddenAt: null,
        },
      });
      await writeAdminAudit(
        tx,
        actor,
        'Testimonies',
        `Allowed and published held testimony from ${displayName} (${existing.eventType}).`,
        'APPROVAL',
        { testimonyId: existing.id, action: 'ALLOW' },
      );
    });
    return { id: existing.id, status: 'approved' };
  }

  await prisma.$transaction(async (tx) => {
    await tx.testimony.update({
      where: { id: existing.id },
      data: {
        status: TestimonyStatus.DELETED,
        isPublic: false,
        deletedBy: actorName,
        deletedAt: now,
      },
    });
    await writeAdminAudit(
      tx,
      actor,
      'Testimonies',
      `Deleted red-flagged testimony from ${displayName} (${existing.eventType}).`,
      'REJECTION',
      { testimonyId: existing.id, action: 'DELETE' },
    );
  });
  if (existing.photoPath) {
    await deleteTestimonyPhoto(existing.photoPath);
  }
  return { id: existing.id, status: 'deleted' };
}
