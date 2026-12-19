import 'server-only';
import { PAYMENT_PROOF_MAX_BYTES } from '@/config/payment-channels';
import { ChatRequestError, requireChatOrigin } from '@/lib/chatbot/request';

const fieldLimit = 64 * 1024;

// Content-Length may be absent or incorrect; enforce the limit while reading too.
export async function boundedSubmission(request: Request, fields: readonly string[]) {
  requireChatOrigin(request);
  const type = request.headers.get('content-type') || '';
  const mime = type.split(';')[0].toLowerCase().trim();
  const multipart = mime === 'multipart/form-data';
  if (!multipart && mime !== 'application/json')
    throw new ChatRequestError('Invalid submission format.', 415);
  const limit = fieldLimit + (multipart ? PAYMENT_PROOF_MAX_BYTES : 0);
  const tooLarge = () =>
    new ChatRequestError('The submission is too large. Images must be 4 MB or smaller.', 413);
  if (Number(request.headers.get('content-length')) > limit) throw tooLarge();
  const reader = request.body?.getReader();
  if (!reader) throw new ChatRequestError('Empty submission.');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw tooLarge();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const response = new Response(new Uint8Array(Buffer.concat(chunks)), {
    headers: { 'Content-Type': type },
  });
  if (!multipart) {
    const json: unknown = await response.json();
    if (!json || typeof json !== 'object' || Array.isArray(json))
      throw new ChatRequestError('Invalid submission.');
    return json as Record<string, unknown>;
  }
  let form: FormData;
  try {
    form = await response.formData();
  } catch {
    throw new ChatRequestError('Invalid upload.');
  }
  let fileCount = 0;
  let fieldSize = 0;
  for (const [key, value] of form) {
    if (typeof value === 'string') {
      fieldSize += Buffer.byteLength(value);
      if (fieldSize > fieldLimit) throw tooLarge();
    } else if (!fields.includes(key) || ++fileCount > 1 || form.getAll(key).length !== 1) {
      throw new ChatRequestError('Only one supported image is allowed.');
    }
  }
  return form;
}
