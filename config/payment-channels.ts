export type PaymentChannelKind = 'wallet' | 'bank' | 'cash';

export type PaymentTransferMode = 'qr' | 'account' | 'cash';

export interface PaymentQrCodeConfig {
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
  readonly downloadFileName: string;
  readonly networkLabel: string;
  readonly feeNote: string;
}

export interface PaymentChannel {
  readonly id: string;
  readonly label: string;
  readonly kind: PaymentChannelKind;
  readonly accountName: string;
  readonly accountNumber: string;
  readonly accountType?: string;
  readonly note: string;
  readonly qrCode?: PaymentQrCodeConfig;
}

export const PAYMENT_PROOF_ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

export const PAYMENT_PROOF_ACCEPT_ATTRIBUTE = PAYMENT_PROOF_ALLOWED_MIME_TYPES.join(',');

export const PAYMENT_PROOF_MAX_BYTES = 5 * 1024 * 1024;

export const PAYMENT_CHANNELS: readonly PaymentChannel[] = [
  {
    id: 'GCash',
    label: 'GCash',
    kind: 'wallet',
    accountName: 'FRANCIS SORIANO',
    accountNumber: '09209681967',
    accountType: 'GCash E-Wallet',
    note: 'Scan the official InstaPay QR code or transfer directly to our GCash mobile number.',
    qrCode: {
      src: '/images/booking/payment-qr/gcash-qr.png',
      width: 159,
      height: 208,
      alt: 'Official Zion Events Place GCash InstaPay QR code for Francis Soriano (09209681967)',
      downloadFileName: 'Zion-Events-Place-GCash-QR.png',
      networkLabel: 'InstaPay QR',
      feeNote: 'Transfer fees may apply.',
    },
  },
  {
    id: 'BPI',
    label: 'BPI',
    kind: 'bank',
    accountName: 'FRANCIS SORIANO',
    accountNumber: '0325800348',
    accountType: 'Current Account',
    note: 'Scan the official BPI InstaPay QR code or transfer to our BPI Current Account.',
    qrCode: {
      src: '/images/booking/payment-qr/bpi-qr.png',
      width: 222,
      height: 238,
      alt: 'Official Zion Events Place BPI InstaPay QR code for Francis Soriano Current Account (0325800348)',
      downloadFileName: 'Zion-Events-Place-BPI-QR.png',
      networkLabel: 'InstaPay QR',
      feeNote: 'Transfer fees may apply.',
    },
  },
  {
    id: 'BDO',
    label: 'BDO',
    kind: 'bank',
    accountName: 'FRANCIS SORIANO',
    accountNumber: '002500467011',
    accountType: 'Savings Account',
    note: 'BDO to BDO transfers are free. Fees may apply for non-BDO transfers.',
    qrCode: {
      src: '/images/booking/payment-qr/bdo-qr.png',
      width: 216,
      height: 242,
      alt: 'Official Zion Events Place BDO InstaPay QR code for Francis Soriano Savings Account (002500467011)',
      downloadFileName: 'Zion-Events-Place-BDO-QR.png',
      networkLabel: 'InstaPay QR',
      feeNote: 'BDO to BDO transfers are free. Fees may apply for non-BDO transfers.',
    },
  },
  {
    id: 'Maya',
    label: 'Maya',
    kind: 'wallet',
    accountName: 'Zion Events Place',
    accountNumber: '0917 884 2190',
    accountType: 'Mobile Wallet',
    note: 'Instant mobile wallet transfer, or switch to GCash, BPI, or BDO to scan an official InstaPay QR code.',
  },
  {
    id: 'GoTyme',
    label: 'GoTyme',
    kind: 'wallet',
    accountName: 'Zion Events Place',
    accountNumber: '0148 9203 7714',
    accountType: 'Digital Bank',
    note: 'Digital bank transfer or InstaPay transfer to any official Zion QR account.',
  },
  {
    id: 'Metrobank',
    label: 'Metrobank',
    kind: 'bank',
    accountName: 'Zion Events Place Corp.',
    accountNumber: '007-412-50891-3',
    accountType: 'Bank Transfer',
    note: 'InstaPay / PESONet bank transfer.',
  },
  {
    id: 'UnionBank',
    label: 'UnionBank',
    kind: 'bank',
    accountName: 'Zion Events Place Corp.',
    accountNumber: '1094 2810 4456',
    accountType: 'Bank Transfer',
    note: 'InstaPay / PESONet bank transfer.',
  },
  {
    id: 'On-Hand Cash',
    label: 'On-Hand Cash',
    kind: 'cash',
    accountName: 'Zion Events Place Admin Office',
    accountNumber: 'Direct to Zion Admin',
    accountType: 'In-Person Cash',
    note: 'Cash downpayment handed directly to Zion admin with signed official receipt.',
  },
] as const;

export const QR_ENABLED_PAYMENT_CHANNELS: readonly PaymentChannel[] = PAYMENT_CHANNELS.filter(
  (channel) => Boolean(channel.qrCode),
);

export function getPaymentChannelById(id: string): PaymentChannel {
  return PAYMENT_CHANNELS.find((channel) => channel.id === id) ?? PAYMENT_CHANNELS[0];
}

export function getDefaultTransferModeForChannel(channel: PaymentChannel): PaymentTransferMode {
  if (channel.kind === 'cash') return 'cash';
  return channel.qrCode ? 'qr' : 'account';
}

export function formatPaymentProofSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isAllowedPaymentProofMimeType(mimeType: string): boolean {
  return (PAYMENT_PROOF_ALLOWED_MIME_TYPES as readonly string[]).includes(
    mimeType.trim().toLowerCase(),
  );
}

export function validatePaymentProofFileMeta(
  file: { name: string; type: string; size: number } | null | undefined,
): string {
  if (!file || !file.name.trim()) {
    return 'Please upload a clear payment proof screenshot (PNG, JPG, or WebP) so our admin verification team can confirm your payment.';
  }
  if (!isAllowedPaymentProofMimeType(file.type)) {
    return 'Payment proof must be an image screenshot in PNG, JPG, or WebP format.';
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return 'The selected payment screenshot appears empty. Please upload a valid image.';
  }
  if (file.size > PAYMENT_PROOF_MAX_BYTES) {
    return 'Payment proof screenshot must not exceed 5 MB.';
  }
  return '';
}

export interface DownpaymentValidationInput {
  method: string;
  senderName: string;
  referenceNumber: string;
  receiptFileName: string;
  receiptMimeType: string;
  receiptByteSize: number;
  hasReceiptFile: boolean;
  agreedToTerms: boolean;
}

export interface DownpaymentValidationResult {
  valid: boolean;
  field?: 'senderName' | 'referenceNumber' | 'receipt' | 'agreedToTerms';
  message: string;
}

export function validateDownpaymentSubmission(
  input: DownpaymentValidationInput,
): DownpaymentValidationResult {
  const channel = getPaymentChannelById(input.method);
  const isCashPayment = channel.kind === 'cash';

  if (input.senderName.trim().length < 3) {
    return {
      valid: false,
      field: 'senderName',
      message: isCashPayment
        ? 'Please enter the client or payer name who handed the cash downpayment.'
        : 'Please enter the sender or account holder name used for the transfer.',
    };
  }

  const cleanRef = input.referenceNumber.trim();
  const minRefLength = isCashPayment ? 4 : 6;
  if (cleanRef.length < minRefLength || !/^[a-zA-Z0-9\-_\s#]+$/.test(cleanRef)) {
    return {
      valid: false,
      field: 'referenceNumber',
      message: isCashPayment
        ? 'Please enter the official receipt or acknowledgement number from Zion admin (at least 4 characters).'
        : 'Please enter a valid payment reference number (at least 6 characters).',
    };
  }

  if (!input.hasReceiptFile || !input.receiptFileName.trim()) {
    return {
      valid: false,
      field: 'receipt',
      message: isCashPayment
        ? 'A clear photo or screenshot of the signed cash receipt is required for admin payment verification.'
        : 'A clear payment confirmation screenshot is required as the primary verification reference for Zion admin.',
    };
  }

  const proofError = validatePaymentProofFileMeta({
    name: input.receiptFileName,
    type: input.receiptMimeType,
    size: input.receiptByteSize,
  });
  if (proofError) {
    return {
      valid: false,
      field: 'receipt',
      message: proofError,
    };
  }

  if (!input.agreedToTerms) {
    return {
      valid: false,
      field: 'agreedToTerms',
      message: isCashPayment
        ? 'Please confirm that you handed the cash downpayment directly to Zion admin and attached your signed receipt.'
        : 'Please confirm that you have sent the downpayment and attached an authentic payment screenshot to lock in your event date.',
    };
  }

  return { valid: true, message: '' };
}
