import 'server-only';
import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { prisma } from '@/lib/prisma';
import {
  ADMIN_JWT_MAX_AGE_SECONDS,
  adminLoginLookupWhere,
  canAccessAdmin,
  normalizeAdminLoginIdentifier,
  parseRememberMeFlag,
  resolveAdminSessionDurationMinutes,
  validateAdminLoginPassword,
} from './domain';
import { localAdminAccessConfig, validateLocalAdminAccess } from './local-access';
import { getAdminPreferences } from './preferences';

const dummyHash = '$2b$12$Y7BhLbYrE/BlxtDJYZPPyeM57oiYOQCxhYEaACprXcShgQ.yCJTH2';
const LOGIN_IDENTIFIER_MAX_ATTEMPTS = 8;
const LOGIN_IP_MAX_ATTEMPTS = 25;

function extractClientIp(request: Request): string {
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp && realIp.length <= 64) return realIp;
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (forwarded && forwarded.length <= 64) return forwarded;
  return '';
}

async function incrementRateLimit(rawKey: string): Promise<number> {
  const key = createHash('sha256').update(rawKey).digest('hex');
  const limits = await prisma.$queryRaw<{ attempts: number }[]>`
    INSERT INTO zion_admin_rate_limits (key, attempts, "windowAt") VALUES (${key}, 1, NOW())
    ON CONFLICT (key) DO UPDATE SET
      attempts = CASE
        WHEN zion_admin_rate_limits."windowAt" < NOW() - INTERVAL '15 minutes' THEN 1
        ELSE zion_admin_rate_limits.attempts + 1
      END,
      "windowAt" = CASE
        WHEN zion_admin_rate_limits."windowAt" < NOW() - INTERVAL '15 minutes' THEN NOW()
        ELSE zion_admin_rate_limits."windowAt"
      END
    RETURNING attempts`;
  return limits[0]?.attempts ?? 1;
}
export const { auth, handlers, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  pages: { signIn: '/admin' },
  // Cookie upper bound accommodates remembered sessions; exact expiry is strictly enforced
  // per session by prisma.accountSession.expiresAt and token.sessionExpiresAt.
  session: { strategy: 'jwt', maxAge: ADMIN_JWT_MAX_AGE_SECONDS },
  providers: [
    Credentials({
      credentials: {
        identifier: { type: 'text' },
        email: { type: 'text' },
        password: { type: 'password' },
        rememberMe: { type: 'text' },
        localAccessToken: { type: 'password' },
      },
      async authorize(credentials, request) {
        const localAccess = validateLocalAdminAccess(credentials.localAccessToken, request);
        if (credentials.localAccessToken && !localAccess) return null;
        const rawIdentifier =
          localAccess?.email ??
          (typeof credentials.identifier === 'string' && credentials.identifier.trim()
            ? credentials.identifier
            : credentials.email);
        const identifier = normalizeAdminLoginIdentifier(rawIdentifier);
        const passwordValidation = localAccess
          ? { ok: true as const, value: '' }
          : validateAdminLoginPassword(credentials.password);
        const password = passwordValidation.ok ? passwordValidation.value : '';
        const rememberMe = !localAccess && parseRememberMeFlag(credentials.rememberMe);
        if (!identifier || !passwordValidation.ok) return null;
        if (!localAccess && bcrypt.truncates(password)) return null;
        // Atomic database-backed throttling is shared by all application instances.
        if (!localAccess) {
          const identifierAttempts = await incrementRateLimit(`login:${identifier}`);
          const clientIp = extractClientIp(request);
          const ipAttempts = clientIp ? await incrementRateLimit(`login-ip:${clientIp}`) : 0;
          if (
            identifierAttempts > LOGIN_IDENTIFIER_MAX_ATTEMPTS ||
            ipAttempts > LOGIN_IP_MAX_ATTEMPTS
          ) {
            await prisma.auditLog.create({
              data: {
                userName: 'Sign-in attempt',
                userRole: 'UNKNOWN',
                action: 'LOGIN_FAILED',
                module: 'Authentication',
                description:
                  'An administrator sign-in was temporarily throttled due to repeated attempts.',
                status: 'FAILED',
                source: 'zion-admin',
              },
            });
            return null;
          }
        }
        const user = await prisma.user.findFirst({ where: adminLoginLookupWhere(identifier) });
        const valid =
          Boolean(localAccess) ||
          (await bcrypt.compare(password, user?.passwordHash ?? dummyHash)) === true;
        if (
          !user ||
          (!localAccess && !user.passwordHash) ||
          !valid ||
          !canAccessAdmin(user.role, user.status)
        ) {
          await prisma.auditLog.create({
            data: {
              userName: 'Sign-in attempt',
              userRole: 'UNKNOWN',
              action: 'LOGIN_FAILED',
              module: 'Authentication',
              description: 'An administrator sign-in was rejected.',
              status: 'FAILED',
              source: 'zion-admin',
            },
          });
          return null;
        }
        if (!localAccess) {
          const identifierKey = createHash('sha256').update(`login:${identifier}`).digest('hex');
          await prisma.adminRateLimit.deleteMany({ where: { key: identifierKey } });
        }
        await prisma.auditLog.create({
          data: {
            userId: user.id,
            userName: user.fullName || user.username,
            userRole: user.role,
            action: 'LOGIN',
            module: 'Authentication',
            description: localAccess
              ? 'Administrator signed in using temporary local development access.'
              : rememberMe
                ? 'Administrator signed in with remembered session.'
                : 'Administrator signed in.',
            status: 'SUCCESS',
            source: 'zion-admin',
          },
        });
        const configuredTimeoutMinutes = localAccess
          ? 8 * 60
          : (await getAdminPreferences()).settings.admin.security.sessionTimeoutMinutes;
        const sessionMinutes = resolveAdminSessionDurationMinutes({
          rememberMe,
          configuredTimeoutMinutes,
          isLocalAccess: Boolean(localAccess),
        });
        const expiresAt = new Date(
          Math.min(Date.now() + sessionMinutes * 60 * 1000, localAccess?.expiresAt ?? Infinity),
        );
        const session = await prisma.accountSession.create({
          data: {
            userId: user.id,
            sessionTokenHash: createHash('sha256').update(randomBytes(32)).digest('hex'),
            expiresAt,
            accessScope:
              user.mustChangePassword || user.status === 'PASSWORD_RESET_REQUIRED'
                ? 'PASSWORD_CHANGE_ONLY'
                : 'FULL_ACCESS',
          },
        });
        return {
          id: user.id,
          name: user.fullName || user.username,
          email: user.email,
          passwordChangedAt: user.lastPasswordChangedAt?.getTime() ?? 0,
          accountSessionId: session.id,
          sessionExpiresAt: expiresAt.getTime(),
          localDevelopmentAccess: Boolean(localAccess),
          localAccessExpiresAt: localAccess?.expiresAt ?? 0,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const enriched = user as unknown as {
          localDevelopmentAccess: boolean;
          localAccessExpiresAt: number;
          passwordChangedAt: number;
          accountSessionId: string;
          sessionExpiresAt: number;
        };
        token.localDevelopmentAccess = enriched.localDevelopmentAccess;
        token.localAccessExpiresAt = enriched.localAccessExpiresAt;
        token.passwordChangedAt = enriched.passwordChangedAt;
        token.accountSessionId = enriched.accountSessionId;
        token.sessionExpiresAt = enriched.sessionExpiresAt;
      }
      return token;
    },
    async session({ session, token }) {
      const localConfig = token.localDevelopmentAccess ? localAdminAccessConfig() : null;
      const localAccessExpired =
        token.localDevelopmentAccess &&
        (!localConfig ||
          localConfig.email !== token.email ||
          Number(token.localAccessExpiresAt) <= Date.now());
      const sessionExpired =
        typeof token.sessionExpiresAt === 'number' && token.sessionExpiresAt <= Date.now();
      session.user.id = localAccessExpired || sessionExpired ? '' : (token.sub ?? '');
      (session as unknown as { passwordChangedAt: number }).passwordChangedAt = Number(
        token.passwordChangedAt ?? 0,
      );
      (session as unknown as { accountSessionId: string }).accountSessionId = String(
        token.accountSessionId ?? '',
      );
      return session;
    },
  },
  events: {
    async signOut(message) {
      if ('token' in message && typeof message.token?.accountSessionId === 'string') {
        await prisma.accountSession.updateMany({
          where: {
            id: message.token.accountSessionId,
            userId: message.token.sub,
            revokedAt: null,
          },
          data: { revokedAt: new Date() },
        });
        if (message.token.sub) {
          const user = await prisma.user.findUnique({
            where: { id: message.token.sub },
            select: { fullName: true, username: true, role: true },
          });
          await prisma.auditLog.create({
            data: {
              userId: message.token.sub,
              userName: user?.fullName || user?.username || 'Administrator',
              userRole: user?.role || 'UNKNOWN',
              action: 'LOGOUT',
              module: 'Authentication',
              description: 'Signed out; administrator session revoked.',
              status: 'SUCCESS',
              source: 'zion-admin',
            },
          });
        }
      }
    },
  },
});
