import { revalidatePath } from 'next/cache';
import {
  getPublicTestimonies,
  submitTestimony,
  testimonyErrorResponse,
} from '@/lib/testimony-service';
import { requireClientFeature, settingsErrorResponse } from '@/lib/system-settings';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    await requireClientFeature('publicTestimonies');
    const data = await getPublicTestimonies(new URL(request.url), request);
    return Response.json(data, {
      headers: { 'cache-control': 'no-store' },
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'ClientFeatureDisabledError') {
      return settingsErrorResponse(error, 'Unable to load testimonies.');
    }

    return testimonyErrorResponse(error, 'Unable to load testimonies.');
  }
}

export async function POST(request: Request) {
  try {
    await requireClientFeature('testimonySubmissions');
    const result = await submitTestimony(request);
    if (result.isPublic) {
      revalidatePath('/testimonies');
      revalidatePath('/');
    }
    const headers = new Headers();
    if (result.editCookieHeader) {
      headers.append('Set-Cookie', result.editCookieHeader);
    }
    return Response.json(
      {
        id: result.id,
        status: result.status,
        isPublic: result.isPublic,
        flagged: result.flagged,
        flagReasons: result.flagReasons,
        testimony: result.testimony,
        editCode: result.editCode ?? null,
        message: result.message,
      },
      { status: 201, headers },
    );
  } catch (error) {
    if (error instanceof Error && error.name === 'ClientFeatureDisabledError') {
      return settingsErrorResponse(error, 'Unable to submit testimony.');
    }

    return testimonyErrorResponse(error, 'Unable to submit testimony.');
  }
}
