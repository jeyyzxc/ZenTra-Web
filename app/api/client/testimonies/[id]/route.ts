import { revalidatePath } from 'next/cache';
import {
  testimonyErrorResponse,
  updateClientTestimony,
  verifyClientTestimonyEditCode,
} from '@/lib/testimony-service';
import { requireClientFeature, settingsErrorResponse } from '@/lib/system-settings';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireClientFeature('testimonySubmissions');
    const { id } = await context.params;
    const { editCookieHeader, ...body } = await verifyClientTestimonyEditCode(request, id);
    const headers = new Headers();
    if (editCookieHeader) {
      headers.append('Set-Cookie', editCookieHeader);
    }
    return Response.json(body, { status: 200, headers });
  } catch (error) {
    if (error instanceof Error && error.name === 'ClientFeatureDisabledError') {
      return settingsErrorResponse(error, 'Unable to verify edit access.');
    }

    return testimonyErrorResponse(error, 'Unable to verify edit access.');
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireClientFeature('testimonySubmissions');
    const { id } = await context.params;
    const { editCookieHeader, ...body } = await updateClientTestimony(request, id);
    revalidatePath('/testimonies');
    revalidatePath('/');
    const headers = new Headers();
    if (editCookieHeader) {
      headers.append('Set-Cookie', editCookieHeader);
    }
    return Response.json(body, { status: 200, headers });
  } catch (error) {
    if (error instanceof Error && error.name === 'ClientFeatureDisabledError') {
      return settingsErrorResponse(error, 'Unable to update testimony.');
    }

    return testimonyErrorResponse(error, 'Unable to update testimony.');
  }
}
