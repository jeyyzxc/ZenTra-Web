import { requireAdmin } from '@/lib/admin/access';
import { canPreview } from '@/lib/attachment-access';
import { isAttachmentCategory, isAttachmentName } from '@/lib/attachment-path';
import { imageResponse, missingImage } from '@/lib/attachment-response';
import { readAttachment } from '@/lib/private-storage';
import { prisma } from '@/lib/prisma';
import { getClientFeatureAvailability } from '@/lib/system-settings';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  request: Request,
  context: { params: Promise<{ category: string; name: string }> },
) {
  const { category, name } = await context.params;
  if (!isAttachmentCategory(category) || !isAttachmentName(name)) return missingImage();
  const objectPath = category + '/' + name;
  try {
    if (category === 'testimony-photos') {
      const testimony = await prisma.testimony.findFirst({
        where: { photoPath: objectPath, deletedAt: null },
        select: { status: true, isPublic: true },
      });
      if (!testimony) return missingImage();
      if (
        !testimony.isPublic ||
        testimony.status !== 'APPROVED' ||
        !(await getClientFeatureAvailability('publicTestimonies')).enabled
      ) {
        await requireAdmin();
      }
    } else if (!canPreview(request, '/api/attachments/' + objectPath)) {
      await requireAdmin();
    }
    return imageResponse(name, await readAttachment(category, name));
  } catch {
    return missingImage();
  }
}
