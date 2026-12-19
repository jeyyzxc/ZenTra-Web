import 'server-only';

import { createHash, randomUUID } from 'node:crypto';
import { writeAttachment } from '@/lib/private-storage';
import type { AttachmentCategory } from '@/lib/attachment-path';

import { isAllowedPaymentProofMimeType, PAYMENT_PROOF_MAX_BYTES } from '@/config/payment-channels';

export class PaymentProofError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'PaymentProofError';
    this.status = status;
  }
}

export interface StoredPaymentProof {
  provider: 'supabase' | 'local';
  bucket: string;
  objectPath: string;
  checksum: string;
  mimeType: string;
  originalFilename: string;
  byteSize: number;
  accessUrl: string;
}

function cleanSegment(value: string, fallback: string) {
  return (
    value
      .trim()
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 96) || fallback
  );
}

function extensionForMimeType(mimeType: string): string {
  switch (mimeType.toLowerCase()) {
    case 'image/png':
      return '.png';
    case 'image/webp':
      return '.webp';
    default:
      return '.jpg';
  }
}

export function hasValidPaymentProofSignature(bytes: Uint8Array, mimeType: string): boolean {
  const normalized = mimeType.toLowerCase();
  if (normalized === 'image/jpeg') {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  if (normalized === 'image/png') {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }

  if (normalized === 'image/webp') {
    return (
      bytes.length >= 12 &&
      String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
      String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
    );
  }

  return false;
}

export async function validateClientImageFile(
  file: File,
  options: {
    label?: string;
    defaultBaseName?: string;
  } = {},
): Promise<{
  bytes: Buffer;
  checksum: string;
  mimeType: string;
  originalFilename: string;
  byteSize: number;
}> {
  const label = options.label ?? 'Payment proof screenshot';
  const defaultBaseName = options.defaultBaseName ?? 'payment-proof';
  const mimeType = file.type.trim().toLowerCase();
  if (!isAllowedPaymentProofMimeType(mimeType) || file.size <= 0) {
    throw new PaymentProofError(`${label} must be a valid PNG, JPG, or WebP image.`, 400);
  }

  if (file.size > PAYMENT_PROOF_MAX_BYTES) {
    throw new PaymentProofError(`${label} must not exceed 4 MB.`, 400);
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = Buffer.from(arrayBuffer);

  if (bytes.byteLength <= 0 || bytes.byteLength > PAYMENT_PROOF_MAX_BYTES) {
    throw new PaymentProofError(`${label} size is invalid.`, 400);
  }

  if (!hasValidPaymentProofSignature(bytes, mimeType)) {
    throw new PaymentProofError(
      `The uploaded ${label.toLowerCase()} is not a valid PNG, JPG, or WebP image file.`,
      400,
    );
  }

  const checksum = createHash('sha256').update(bytes).digest('hex');
  const originalFilename = cleanSegment(
    file.name || `${defaultBaseName}${extensionForMimeType(mimeType)}`,
    `${defaultBaseName}${extensionForMimeType(mimeType)}`,
  );

  return {
    bytes,
    checksum,
    mimeType,
    originalFilename,
    byteSize: bytes.byteLength,
  };
}

export async function validatePaymentProofFile(file: File): Promise<{
  bytes: Buffer;
  checksum: string;
  mimeType: string;
  originalFilename: string;
  byteSize: number;
}> {
  return validateClientImageFile(file, {
    label: 'Payment proof screenshot',
    defaultBaseName: 'payment-proof',
  });
}

export async function storeClientImageUpload(input: {
  file: File;
  category: AttachmentCategory;
  label: string;
  defaultBaseName: string;
}): Promise<StoredPaymentProof> {
  const { bytes, ...metadata } = await validateClientImageFile(input.file, input);
  const name = randomUUID() + extensionForMimeType(metadata.mimeType);
  try {
    const stored = await writeAttachment(input.category, name, bytes, metadata.mimeType);
    return {
      ...metadata,
      ...stored,
      accessUrl: '/api/attachments/' + stored.objectPath,
    };
  } catch {
    throw new PaymentProofError(
      'Secure image storage is unavailable. Please try again later.',
      503,
    );
  }
}

export async function storePaymentProofScreenshot(input: {
  file: File;
  bookingReference: string;
}): Promise<StoredPaymentProof> {
  return storeClientImageUpload({
    file: input.file,
    category: 'payment-proofs',
    label: 'Payment proof screenshot',
    defaultBaseName: 'payment-proof',
  });
}

export async function storeVisitorIdentificationPhoto(input: {
  file: File;
  visitReference: string;
}): Promise<StoredPaymentProof> {
  return storeClientImageUpload({
    file: input.file,
    category: 'visitor-photos',
    label: 'Visitor identification photo',
    defaultBaseName: 'visitor-photo',
  });
}
