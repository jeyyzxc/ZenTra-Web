import 'server-only';

import { PaymentProofError, storeClientImageUpload } from '@/lib/payment-proof-storage';
import { removeTestimonyPhoto } from '@/lib/private-storage';

export class TestimonyPhotoError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = 'TestimonyPhotoError';
  }
}

export async function uploadTestimonyPhoto(input: { file: File; testimonyId: string }) {
  try {
    const stored = await storeClientImageUpload({
      file: input.file,
      category: 'testimony-photos',
      label: 'Event photo',
      defaultBaseName: 'event-photo',
    });
    return { path: stored.objectPath, publicUrl: stored.accessUrl };
  } catch (error) {
    if (error instanceof PaymentProofError)
      throw new TestimonyPhotoError(error.message, error.status);
    throw error;
  }
}

export async function deleteTestimonyPhoto(path: string) {
  try {
    await removeTestimonyPhoto(path);
  } catch {
    console.warn('[testimonies] Private photo cleanup failed.');
  }
}
