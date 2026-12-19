import 'server-only';

import { mkdir, readFile, realpath, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  isAttachmentCategory,
  isAttachmentName,
  type AttachmentCategory,
} from '@/lib/attachment-path';
import { databaseUrl, supabaseOrigin } from '@/lib/env';
import { PAYMENT_PROOF_MAX_BYTES } from '@/config/payment-channels';

function localStorageEnabled() {
  return (
    process.env.NODE_ENV === 'development' &&
    !process.env.VERCEL &&
    ['localhost', '127.0.0.1', '[::1]'].includes(new URL(databaseUrl()).hostname)
  );
}

// Previously recorded URLs are supported only on the original development machine.
export async function readLegacyProof(folder: string, name: string) {
  if (
    !/^[a-z0-9_-]{1,96}$/i.test(folder) ||
    !/^\d{13}-[a-f0-9]{8}-[a-z0-9._-]{1,110}\.(png|jpe?g|webp)$/i.test(name)
  ) {
    throw new Error('Invalid legacy attachment.');
  }
  const file = path.join(await privateDirectory('payment-proofs'), folder, name);
  if ((await realpath(file)) !== file) throw new Error('Unexpected attachment path.');
  return readFile(file);
}

async function privateDirectory(category: AttachmentCategory, create = false) {
  if (!localStorageEnabled() || !isAttachmentCategory(category))
    throw new Error('Local storage unavailable.');
  const root = await realpath(process.cwd());
  const directory = path.join(root, '.private-uploads', category);
  if (create) await mkdir(directory, { recursive: true, mode: 0o700 });
  if ((await realpath(directory)) !== directory) throw new Error('Unexpected upload directory.');
  return directory;
}

export async function privateBucket(category: AttachmentCategory) {
  const origin = supabaseOrigin();
  const key =
    process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const proofs = process.env.SUPABASE_PAYMENT_PROOFS_BUCKET?.trim() || 'payment-proofs';
  const photos = process.env.SUPABASE_TESTIMONY_PHOTOS_BUCKET?.trim() || 'testimony-photos';
  const bucket = category === 'testimony-photos' ? photos : proofs;
  if (!key || proofs === photos || !/^[a-z0-9][a-z0-9_-]{0,62}$/.test(bucket)) {
    throw new Error('Private storage is not configured.');
  }
  const headers = new Headers({ apikey: key });
  if (!key.startsWith('sb_secret_')) headers.set('Authorization', 'Bearer ' + key);
  const base = origin + '/storage/v1/';
  const options = { headers, cache: 'no-store', redirect: 'error' } as const;
  const response = await fetch(base + 'bucket/' + bucket, {
    ...options,
    signal: AbortSignal.timeout(5000),
  });
  const metadata = response.ok ? await response.json() : null;
  if (metadata?.id !== bucket || metadata?.public !== false)
    throw new Error('Private bucket unavailable.');
  return { base, bucket, options };
}

export async function writeAttachment(
  category: AttachmentCategory,
  name: string,
  bytes: Buffer,
  mimeType: string,
) {
  if (!isAttachmentName(name) || !isAttachmentCategory(category))
    throw new Error('Invalid attachment.');
  const objectPath = category + '/' + name;
  if (localStorageEnabled()) {
    const directory = await privateDirectory(category, true);
    await writeFile(path.join(directory, name), bytes, { flag: 'wx', mode: 0o600 });
    return { provider: 'local' as const, bucket: 'local-uploads', objectPath };
  }
  const { base, bucket, options } = await privateBucket(category);
  options.headers.set('Content-Type', mimeType);
  options.headers.set('x-upsert', 'false');
  const response = await fetch(base + 'object/' + bucket + '/' + objectPath, {
    ...options,
    method: 'POST',
    body: new Uint8Array(bytes),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error('Private upload unavailable.');
  return { provider: 'supabase' as const, bucket, objectPath };
}

export async function readAttachment(category: AttachmentCategory, name: string) {
  if (!isAttachmentName(name) || !isAttachmentCategory(category))
    throw new Error('Invalid attachment.');
  if (localStorageEnabled()) {
    const file = path.join(await privateDirectory(category), name);
    if ((await realpath(file)) !== file) throw new Error('Unexpected attachment path.');
    return readFile(file);
  }
  const { base, bucket, options } = await privateBucket(category);
  const response = await fetch(
    base + 'object/authenticated/' + bucket + '/' + category + '/' + name,
    {
      ...options,
      signal: AbortSignal.timeout(12000),
    },
  );
  if (!response.ok || Number(response.headers.get('content-length')) > PAYMENT_PROOF_MAX_BYTES)
    throw new Error('Attachment unavailable.');
  return new Uint8Array(await response.arrayBuffer());
}

export async function removeTestimonyPhoto(objectPath: string) {
  const [category, name] = objectPath.split('/');
  if (
    category !== 'testimony-photos' ||
    !isAttachmentName(name) ||
    objectPath !== category + '/' + name
  )
    return;
  if (localStorageEnabled()) return unlink(path.join(await privateDirectory(category), name));
  const { base, bucket, options } = await privateBucket(category);
  options.headers.set('Content-Type', 'application/json');
  const response = await fetch(base + 'object/' + bucket, {
    ...options,
    method: 'DELETE',
    body: JSON.stringify({ prefixes: [objectPath] }),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error('Storage cleanup unavailable.');
}
