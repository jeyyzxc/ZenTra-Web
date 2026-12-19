import { readPublicCalendarSnapshot, resolvePublicCalendarQuery } from '@/services/public-calendar';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const parsed = resolvePublicCalendarQuery(
      url.searchParams.get('year'),
      url.searchParams.get('month'),
    );

    if (!parsed.ok) {
      return Response.json(
        { error: parsed.error },
        { status: 400, headers: { 'cache-control': 'no-store' } },
      );
    }

    const snapshot = await readPublicCalendarSnapshot(parsed.value.year, parsed.value.month);
    return Response.json(snapshot, {
      status: 200,
      headers: { 'cache-control': 'no-store' },
    });
  } catch {
    console.error('[public-calendar] Unable to read live Zion calendar availability.');
    return Response.json(
      { error: 'Unable to load the live Zion calendar right now. Please try again shortly.' },
      { status: 503, headers: { 'cache-control': 'no-store' } },
    );
  }
}
