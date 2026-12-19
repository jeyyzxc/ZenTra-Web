export type AttachmentCategory = 'payment-proofs' | 'visitor-photos' | 'testimony-photos';

const filePattern =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.(jpg|png|webp)$/;

export function isAttachmentCategory(category: string): category is AttachmentCategory {
  return (
    category === 'payment-proofs' ||
    category === 'visitor-photos' ||
    category === 'testimony-photos'
  );
}

export function isAttachmentName(name: string) {
  return filePattern.test(name);
}

export function attachmentPath(value: unknown, category: AttachmentCategory): string {
  const prefix = '/api/attachments/' + category + '/';
  return typeof value === 'string' &&
    value.startsWith(prefix) &&
    isAttachmentName(value.slice(prefix.length))
    ? value
    : '';
}
