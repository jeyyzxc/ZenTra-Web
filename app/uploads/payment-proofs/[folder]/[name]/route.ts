import { requireAdmin } from '@/lib/admin/access';
import { imageResponse, missingImage } from '@/lib/attachment-response';
import { readLegacyProof } from '@/lib/private-storage';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  context: { params: Promise<{ folder: string; name: string }> },
) {
  if (process.env.NODE_ENV !== 'development' || process.env.VERCEL) return missingImage();
  try {
    await requireAdmin();
    const { folder, name } = await context.params;
    return imageResponse(name.toLowerCase(), await readLegacyProof(folder, name));
  } catch {
    return missingImage();
  }
}
