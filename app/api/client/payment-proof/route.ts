import { ChatRequestError, createChatBudget, requireChatOrigin } from '@/lib/chatbot/request';
import { PaymentProofError, storePaymentProofScreenshot } from '@/lib/payment-proof-storage';
import { requireClientFeature, settingsErrorResponse } from '@/lib/system-settings';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const consumeUploadBudget = createChatBudget(20, 60_000);
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };

export async function POST(request: Request) {
  try {
    requireChatOrigin(request);
    consumeUploadBudget();
    await requireClientFeature('inquirySubmissions');

    const formData = await request.formData();
    const rawFile = formData.get('paymentProof');
    if (!(rawFile instanceof File) || rawFile.size <= 0) {
      return Response.json(
        { error: 'Please select a valid PNG, JPG, or WebP payment screenshot.' },
        { status: 400, headers },
      );
    }

    const stored = await storePaymentProofScreenshot({
      file: rawFile,
      bookingReference: 'zeni-booking',
    });

    return Response.json(
      {
        url: stored.publicUrl,
        fileName: stored.originalFilename,
        mimeType: stored.mimeType,
        byteSize: stored.byteSize,
        checksum: stored.checksum,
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
      return settingsErrorResponse(error, 'Unable to upload payment proof right now.');
    }
    console.error('[payment-proof] Upload failed:', error);
    return Response.json(
      { error: 'Unable to upload payment screenshot right now. Please try again.' },
      { status: 500, headers },
    );
  }
}
