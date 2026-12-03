import 'server-only';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import type { AdminActor } from '@/lib/admin/access';
import { AdminError } from '@/lib/admin/errors';
import { writeAdminAudit } from './audit';
import {
  ADMIN_PASSWORD_CHANGE_LOCKOUT_MINUTES,
  ADMIN_PASSWORD_CHANGE_MAX_ATTEMPTS,
  ADMIN_PASSWORD_HISTORY_LIMIT,
  validateAdminNewPassword,
} from '@/lib/admin/domain';

export async function updateAdminProfile(raw: unknown, actor: AdminActor) {
  const input = z
    .object({
      op: z.literal('profile'),
      fullName: z.string().trim().min(2).max(180),
      contactNumber: z.string().trim().max(20),
      currentPassword: z.string().max(128).default(''),
      newPassword: z.string().max(128).default(''),
      confirmPassword: z.string().max(128).optional(),
    })
    .strict()
    .parse(raw);
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: actor.id },
  });
  if (actor.mustChangePassword && !input.newPassword)
    throw new AdminError('A new password is required.');

  let existingHistoryCount = 0;
  if (input.newPassword) {
    const now = new Date();
    if (user.passwordChangeLockedUntil && user.passwordChangeLockedUntil > now) {
      await prisma.auditLog.create({
        data: {
          userId: actor.id,
          userName: actor.fullName || actor.username,
          userRole: actor.role,
          action: 'PASSWORD_CHANGE',
          module: 'Profile',
          description:
            'Blocked password change attempt while temporary password-change lockout was active.',
          status: 'FAILED',
          source: 'zion-admin',
        },
      });
      const minutesLeft = Math.max(
        1,
        Math.ceil((user.passwordChangeLockedUntil.getTime() - now.getTime()) / 60_000),
      );
      throw new AdminError(
        `Too many incorrect current password attempts. Try again in ${minutesLeft} minute${minutesLeft === 1 ? '' : 's'}.`,
        429,
      );
    }

    if (input.confirmPassword !== undefined && input.confirmPassword !== input.newPassword) {
      throw new AdminError('New password and confirmation password do not match.');
    }

    const policyCheck = validateAdminNewPassword(input.newPassword, {
      currentPassword: input.currentPassword,
      email: user.email,
      username: user.username,
      fullName: user.fullName || input.fullName,
    });
    if (!policyCheck.ok || bcrypt.truncates(input.newPassword)) {
      throw new AdminError(
        policyCheck.ok ? 'Password must be 72 UTF-8 bytes or fewer.' : policyCheck.error,
      );
    }

    if (
      !input.currentPassword ||
      !user.passwordHash ||
      !(await bcrypt.compare(input.currentPassword, user.passwordHash))
    ) {
      const priorAttempts =
        user.passwordChangeLockedUntil && user.passwordChangeLockedUntil <= now
          ? 0
          : user.passwordChangeAttemptCount;
      const nextAttempts = priorAttempts + 1;
      const shouldLock = nextAttempts >= ADMIN_PASSWORD_CHANGE_MAX_ATTEMPTS;
      const lockedUntil = shouldLock
        ? new Date(now.getTime() + ADMIN_PASSWORD_CHANGE_LOCKOUT_MINUTES * 60_000)
        : null;
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: actor.id },
          data: {
            passwordChangeAttemptCount: nextAttempts,
            passwordChangeLockedUntil: lockedUntil,
          },
        });
        await tx.auditLog.create({
          data: {
            userId: actor.id,
            userName: actor.fullName || actor.username,
            userRole: actor.role,
            action: 'PASSWORD_CHANGE',
            module: 'Profile',
            description: shouldLock
              ? `Incorrect current password attempt ${nextAttempts}; password changes locked for ${ADMIN_PASSWORD_CHANGE_LOCKOUT_MINUTES} minutes.`
              : `Incorrect current password attempt (${nextAttempts}/${ADMIN_PASSWORD_CHANGE_MAX_ATTEMPTS}).`,
            status: 'FAILED',
            source: 'zion-admin',
          },
        });
      });
      throw new AdminError(
        shouldLock
          ? `Too many incorrect current password attempts. Password changes are locked for ${ADMIN_PASSWORD_CHANGE_LOCKOUT_MINUTES} minutes.`
          : 'Current password is incorrect.',
        shouldLock ? 429 : 400,
      );
    }

    const recentHistory = await prisma.passwordHistory.findMany({
      where: { userId: actor.id },
      orderBy: { createdAt: 'desc' },
      take: ADMIN_PASSWORD_HISTORY_LIMIT,
      select: { passwordHash: true },
    });
    existingHistoryCount = recentHistory.length;
    const hashesToBlock = [user.passwordHash, ...recentHistory.map((entry) => entry.passwordHash)];
    for (const priorHash of hashesToBlock) {
      if (await bcrypt.compare(input.newPassword, priorHash)) {
        throw new AdminError(
          `You cannot reuse your current password or any of your last ${ADMIN_PASSWORD_HISTORY_LIMIT} passwords.`,
        );
      }
    }
  }

  const passwordHash = input.newPassword ? await bcrypt.hash(input.newPassword, 12) : undefined;
  const changedAt = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: actor.id },
      data: {
        fullName: input.fullName,
        contactNumber: input.contactNumber,
        ...(passwordHash
          ? {
              passwordHash,
              lastPasswordChangedAt: changedAt,
              mustChangePassword: false,
              status: 'ACTIVE',
              passwordChangeAttemptCount: 0,
              passwordChangeLockedUntil: null,
            }
          : {}),
      },
    });
    if (passwordHash) {
      if (existingHistoryCount === 0 && user.passwordHash) {
        await tx.passwordHistory.create({
          data: {
            userId: actor.id,
            passwordHash: user.passwordHash,
            createdAt: user.lastPasswordChangedAt ?? user.createdAt,
          },
        });
      }
      await tx.passwordHistory.create({
        data: {
          userId: actor.id,
          passwordHash,
          createdAt: changedAt,
        },
      });
      await tx.accountSession.updateMany({
        where: { userId: actor.id, revokedAt: null },
        data: { revokedAt: changedAt },
      });
      await tx.accountToken.updateMany({
        where: {
          userId: actor.id,
          usedAt: null,
          tokenType: { in: ['PASSWORD_RESET', 'TEMP_LOGIN'] },
        },
        data: { usedAt: changedAt },
      });
    }
    await writeAdminAudit(
      tx,
      actor,
      'Profile',
      passwordHash
        ? 'Changed own password; password history updated and prior sessions/tokens invalidated.'
        : 'Updated own profile.',
      passwordHash ? 'PASSWORD_CHANGE' : 'PROFILE_UPDATE',
    );
  });
  return { saved: true, signInAgain: Boolean(passwordHash) };
}
