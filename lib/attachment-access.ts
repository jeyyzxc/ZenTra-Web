import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { signingSecret } from '@/lib/env';
import { attachmentPath } from '@/lib/attachment-path';
import { ChatRequestError } from '@/lib/chatbot/request';

const lifetime = 30 * 60;
function signature(path: string, expires: number) {
  return createHmac('sha256', signingSecret())
    .update('attachment:' + path + ':' + expires)
    .digest('base64url');
}

function cookieName(path: string) {
  return path.includes('/visitor-photos/') ? 'zion_visit_preview' : 'zion_proof_preview';
}

export function previewCookie(path: string, now = Date.now()) {
  const expires = now + lifetime * 1000;
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${cookieName(path)}=${expires}.${signature(path, expires)}; Path=/api; Max-Age=${lifetime}; HttpOnly; SameSite=Strict${secure}`;
}

export function canPreview(request: Request, path: string, now = Date.now()) {
  const prefix = cookieName(path) + '=';
  const cookie = request.headers
    .get('cookie')
    ?.split(';')
    .map((pair) => pair.trim())
    .find((pair) => pair.startsWith(prefix))
    ?.slice(prefix.length);
  if (!cookie || !/^\d{13}\.[\w-]{43}$/.test(cookie)) return false;
  const [timestamp, token] = cookie.split('.');
  const expires = Number(timestamp);
  return (
    expires > now &&
    expires <= now + lifetime * 1000 &&
    timingSafeEqual(Buffer.from(token), Buffer.from(signature(path, expires)))
  );
}

export function checkSubmittedAttachment(
  request: Request,
  action?: { type: string; value?: string },
) {
  if (!action?.value || !['submit_direct_booking', 'submit_site_visit'].includes(action.type))
    return;
  let data;
  try {
    data = JSON.parse(action.value);
  } catch {
    return; // The booking validator handles malformed form submissions.
  }
  const isProof = action.type === 'submit_direct_booking';
  const value = isProof ? data?.proofUrl : data?.visitorPhotoUrl;
  if (!value) return;
  const path = attachmentPath(value, isProof ? 'payment-proofs' : 'visitor-photos');
  if (!path || !canPreview(request, path))
    throw new ChatRequestError('Please upload your image again to continue.', 403);
}
