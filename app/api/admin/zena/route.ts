import { Prisma } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { ZodError, z } from 'zod';
import { AdminError, adminResponse, checkMutationOrigin, requireAdmin } from '@/lib/admin/access';
import {
  buildZenaOperationalSnapshot,
  executeZenaAction,
  runZenaAdminTurn,
} from '@/lib/admin/zena-engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const zenaPostSchema = z.union([
  z.object({
    question: z.string().trim().min(1, 'Enter a question for Zenti.').max(1000),
    sessionId: z.string().trim().min(1).max(120).optional(),
    activeModule: z.string().trim().max(60).optional(),
  }),
  z.object({
    action: z.record(z.string(), z.unknown()),
    sessionId: z.string().trim().min(1).max(120).optional(),
    activeModule: z.string().trim().max(60).optional(),
  }),
]);

function handleZenaError(error: unknown) {
  if (error instanceof AdminError) return adminResponse({ error: error.message }, error.status);
  if (error instanceof ZodError) {
    return adminResponse(
      { error: error.issues.map((issue) => issue.message).join('; ') || 'Invalid request.' },
      400,
    );
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    return adminResponse(
      { error: 'This receipt or reference already exists. Do not record it twice.' },
      409,
    );
  }
  console.error('[zena-admin] Request failed:', error instanceof Error ? error.name : 'unknown');
  return adminResponse(
    { error: 'Zenti is temporarily unable to access admin data. Please try again shortly.' },
    503,
  );
}

export async function GET() {
  try {
    await requireAdmin();
    const snapshot = await buildZenaOperationalSnapshot();
    return adminResponse({
      pulse: snapshot.pulse,
      assistant: {
        name: 'Zenti',
        role: 'Admin Concierge',
      },
    });
  } catch (error) {
    return handleZenaError(error);
  }
}

export async function POST(request: Request) {
  try {
    checkMutationOrigin(request);
    const actor = await requireAdmin();
    const rawBody = await request.text();
    if (rawBody.length > 20_000) {
      throw new AdminError('Request is too large.', 413);
    }
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawBody);
    } catch {
      throw new AdminError('Invalid JSON payload.', 400);
    }

    const input = zenaPostSchema.parse(parsedJson);
    const sessionId = input.sessionId || `zena-${actor.id}`;

    if ('action' in input) {
      const reply = await executeZenaAction(input.action, actor);
      revalidatePath('/admin', 'layout');
      return adminResponse(reply);
    }

    const reply = await runZenaAdminTurn({
      question: input.question,
      sessionId,
      activeModule: input.activeModule,
      actor,
    });
    return adminResponse(reply);
  } catch (error) {
    return handleZenaError(error);
  }
}
