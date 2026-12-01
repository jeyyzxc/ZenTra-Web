import 'server-only';

import { createHash, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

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
  publicUrl: string;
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

function encodedObjectPath(objectPath: string) {
  return objectPath.split('/').map(encodeURIComponent).join('/');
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
    throw new PaymentProofError(`${label} must not exceed 5 MB.`, 400);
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

function supabaseStorageConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const serviceRoleKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket =
    process.env.SUPABASE_PAYMENT_PROOFS_BUCKET ||
    process.env.SUPABASE_TESTIMONY_PHOTOS_BUCKET ||
    'payment-proofs';

  if (!url || !serviceRoleKey) {
    return null;
  }

  return { url, serviceRoleKey, bucket };
}

async function tryUploadToSupabase(input: {
  objectPath: string;
  bytes: Buffer;
  mimeType: string;
}): Promise<{ bucket: string; publicUrl: string } | null> {
  const config = supabaseStorageConfig();
  if (!config) return null;

  try {
    const response = await fetch(
      `${config.url}/storage/v1/object/${encodeURIComponent(config.bucket)}/${encodedObjectPath(input.objectPath)}`,
      {
        method: 'POST',
        headers: {
          apikey: config.serviceRoleKey,
          Authorization: `Bearer ${config.serviceRoleKey}`,
          'Content-Type': input.mimeType,
          'x-upsert': 'false',
        },
        body: new Uint8Array(input.bytes),
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (!response.ok) {
      return null;
    }

    return {
      bucket: config.bucket,
      publicUrl: `${config.url}/storage/v1/object/public/${encodeURIComponent(config.bucket)}/${encodedObjectPath(input.objectPath)}`,
    };
  } catch {
    return null;
  }
}

async function persistLocally(input: {
  category: 'payment-proofs' | 'visitor-photos';
  folder: string;
  fileName: string;
  bytes: Buffer;
}): Promise<{ bucket: string; objectPath: string; publicUrl: string }> {
  const relativeDir = path.join('public', 'uploads', input.category, input.folder);
  const absoluteDir = path.join(process.cwd(), relativeDir);
  await mkdir(absoluteDir, { recursive: true });
  await writeFile(path.join(absoluteDir, input.fileName), input.bytes);

  const objectPath = `${input.category}/${input.folder}/${input.fileName}`;
  return {
    bucket: 'local-uploads',
    objectPath,
    publicUrl: `/uploads/${objectPath}`,
  };
}

export async function storeClientImageUpload(input: {
  file: File;
  category: 'payment-proofs' | 'visitor-photos';
  reference: string;
  label: string;
  defaultBaseName: string;
}): Promise<StoredPaymentProof> {
  const validated = await validateClientImageFile(input.file, {
    label: input.label,
    defaultBaseName: input.defaultBaseName,
  });
  const safeFolder = cleanSegment(input.reference || input.defaultBaseName, input.defaultBaseName);
  const ext = path.extname(validated.originalFilename) || extensionForMimeType(validated.mimeType);
  const baseName = cleanSegment(
    validated.originalFilename.replace(/\.[^.]+$/, ''),
    input.defaultBaseName,
  );
  const uniqueFileName = `${Date.now()}-${randomUUID().slice(0, 8)}-${baseName}${ext}`;
  const objectPath = `${input.category}/${safeFolder}/${uniqueFileName}`;

  const remote = await tryUploadToSupabase({
    objectPath,
    bytes: validated.bytes,
    mimeType: validated.mimeType,
  });

  if (remote) {
    return {
      provider: 'supabase',
      bucket: remote.bucket,
      objectPath,
      checksum: validated.checksum,
      mimeType: validated.mimeType,
      originalFilename: validated.originalFilename,
      byteSize: validated.byteSize,
      publicUrl: remote.publicUrl,
    };
  }

  const local = await persistLocally({
    category: input.category,
    folder: safeFolder,
    fileName: uniqueFileName,
    bytes: validated.bytes,
  });

  return {
    provider: 'local',
    bucket: local.bucket,
    objectPath: local.objectPath,
    checksum: validated.checksum,
    mimeType: validated.mimeType,
    originalFilename: validated.originalFilename,
    byteSize: validated.byteSize,
    publicUrl: local.publicUrl,
  };
}

export async function storePaymentProofScreenshot(input: {
  file: File;
  bookingReference: string;
}): Promise<StoredPaymentProof> {
  return storeClientImageUpload({
    file: input.file,
    category: 'payment-proofs',
    reference: input.bookingReference || 'booking',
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
    reference: input.visitReference || 'ocular-visit',
    label: 'Visitor identification photo',
    defaultBaseName: 'visitor-photo',
  });
}
