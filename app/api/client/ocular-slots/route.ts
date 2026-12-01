import { getOcularVisitDateAvailability } from '@/lib/ocular-visit-slots';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const date = (url.searchParams.get('date') ?? '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return Response.json({ error: 'A valid date (YYYY-MM-DD) is required.' }, { status: 400 });
    }

    const availability = await getOcularVisitDateAvailability(date);
    return Response.json(availability, {
      status: 200,
      headers: { 'cache-control': 'no-store' },
    });
  } catch (error) {
    console.error('[ocular-slots] Unable to read slot availability:', error);
    return Response.json(
      { error: 'Unable to check ocular visit time slots right now.' },
      { status: 500 },
    );
  }
}
