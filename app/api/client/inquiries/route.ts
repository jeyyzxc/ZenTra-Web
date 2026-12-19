import { previewCookie } from '@/lib/attachment-access';
import { after } from 'next/server';
import { inquiryErrorResponse, submitInquiry } from '@/lib/inquiry-service';
import { requireClientFeature, settingsErrorResponse } from '@/lib/system-settings';
import {
  deliverOperationalWebhook,
  operationalWebhooksEnabled,
  queueOperationalWebhook,
} from '@/services/orchestration/operational-webhook.service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    await requireClientFeature('inquirySubmissions');
    const result = await submitInquiry(request);
    const { orchestrationPayload } = result;
    const response = {
      id: result.id,
      inquiryReference: result.inquiryReference,
      bookingReference: result.bookingReference,
      emailSent: result.emailSent,
      emailQueued: result.emailQueued,
      emailRecipient: result.emailRecipient,
      message: result.message,
      ...(result.paymentProof ? { paymentProof: result.paymentProof } : {}),
      ...(result.visitorPhoto ? { visitorPhoto: result.visitorPhoto } : {}),
    };
    if (await operationalWebhooksEnabled()) {
      const workflow = await queueOperationalWebhook({
        event: 'inquiry.created',
        relatedRecordId: result.id,
        payload: {
          inquiryId: result.id,
          inquiryReference: result.inquiryReference,
          ...orchestrationPayload,
        },
      });
      after(() => deliverOperationalWebhook(workflow.id));
    }
    const headers = new Headers({ 'Cache-Control': 'private, no-store' });
    const path = result.paymentProof?.url || result.visitorPhoto?.url;
    if (path) headers.set('Set-Cookie', previewCookie(path));
    return Response.json(response, { status: 201, headers });
  } catch (error) {
    if (error instanceof Error && error.name === 'ClientFeatureDisabledError') {
      return settingsErrorResponse(error, 'Unable to submit your inquiry.');
    }

    return inquiryErrorResponse(error, 'Unable to submit your inquiry.');
  }
}
