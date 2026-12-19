import 'server-only';
import { PAYMENT_PROOF_MAX_BYTES } from '@/config/payment-channels';
import { hasValidPaymentProofSignature } from '@/lib/payment-proof-storage';

const headers = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; sandbox",
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
};

export function missingImage() {
  return new Response(null, { status: 404, headers });
}

export function imageResponse(name: string, bytes: Uint8Array) {
  const mime = name.endsWith('.png')
    ? 'image/png'
    : name.endsWith('.webp')
      ? 'image/webp'
      : 'image/jpeg';
  if (bytes.byteLength > PAYMENT_PROOF_MAX_BYTES || !hasValidPaymentProofSignature(bytes, mime))
    return missingImage();
  return new Response(new Uint8Array(bytes), { headers: { ...headers, 'Content-Type': mime } });
}
