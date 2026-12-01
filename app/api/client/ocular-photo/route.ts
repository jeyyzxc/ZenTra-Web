import { createChatBudget, requireChatOrigin, ChatRequestError } from '@/lib/chatbot/request';
import { PaymentProofError, storeVisitorIdentificationPhoto } from '@/lib/payment-proof-storage';
import { requireClientFeature, settingsErrorResponse } from '@/lib/system-settings';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const consumeUploadBudget = createChatBudget(25, 60_000);
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };

export async function POST(request: Request) {
  try {
    requireChatOrigin(request);
    consumeUploadBudget();
    await requireClientFeature('inquirySubmissions');

    const formData = await request.formData();
    const rawFile = formData.get('visitorPhoto');
    if (!(rawFile instanceof File) || rawFile.size <= 0) {
      return Response.json(
        { error: 'Please select a valid PNG, JPG, or WebP photo.' },
        { status: 400, headers },
      );
    }

    const stored = await storeVisitorIdentificationPhoto({
      file: rawFile,
      visitReference: 'zeni-ocular',
    });

    return Response.json(
      {
        url: stored.publicUrl,
        fileName: stored.originalFilename,
        byteSize: stored.byteSize,
      },
      { status: 201, headers },
    );
  } catch (error) {
    if (error instanceof ChatRequestError) {
      return Response.json({ error: error.message }, { status: error.status, headers });
    }
    if (error instanceof PaymentProofError) {
      return Response.json({ error: error.message }, { status: error.status, headers });
    }
    if (error instanceof Error && error.name === 'ClientFeatureDisabledError') {
      return settingsErrorResponse(error, 'Unable to upload visitor photo right now.');
    }
    console.error('[ocular-photo] Upload failed:', error);
    return Response.json(
      { error: 'Unable to upload visitor photo right now. You may continue without it.' },
      { status: 500, headers },
    );
  }
}
