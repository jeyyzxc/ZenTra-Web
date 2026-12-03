import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  formatPaymentProofSize,
  getDefaultTransferModeForChannel,
  getPaymentChannelById,
  PAYMENT_CHANNELS,
  PAYMENT_PROOF_MAX_BYTES,
  QR_ENABLED_PAYMENT_CHANNELS,
  validateDownpaymentSubmission,
  validatePaymentProofFileMeta,
} from './payment-channels';
import { hasValidPaymentProofSignature } from '@/lib/payment-proof-storage';

test('Official BPI, BDO, and GCash channels match the verified Francis Soriano accounts and QR assets', () => {
  const bpi = getPaymentChannelById('BPI');
  assert.equal(bpi.accountName, 'FRANCIS SORIANO');
  assert.equal(bpi.accountNumber, '0325800348');
  assert.equal(bpi.accountType, 'Current Account');
  assert.equal(bpi.qrCode?.src, '/images/booking/payment-qr/bpi-qr.png');
  assert.equal(bpi.qrCode?.networkLabel, 'InstaPay QR');

  const bdo = getPaymentChannelById('BDO');
  assert.equal(bdo.accountName, 'FRANCIS SORIANO');
  assert.equal(bdo.accountNumber, '002500467011');
  assert.equal(bdo.accountType, 'Savings Account');
  assert.equal(bdo.qrCode?.src, '/images/booking/payment-qr/bdo-qr.png');
  assert.equal(bdo.qrCode?.networkLabel, 'InstaPay QR');

  const gcash = getPaymentChannelById('GCash');
  assert.equal(gcash.accountName, 'FRANCIS SORIANO');
  assert.equal(gcash.accountNumber, '09209681967');
  assert.equal(gcash.qrCode?.src, '/images/booking/payment-qr/gcash-qr.png');
  assert.equal(gcash.qrCode?.networkLabel, 'InstaPay QR');

  assert.deepEqual(
    QR_ENABLED_PAYMENT_CHANNELS.map((channel) => channel.id),
    ['GCash', 'BPI', 'BDO'],
  );

  for (const channel of QR_ENABLED_PAYMENT_CHANNELS) {
    assert.ok(channel.qrCode);
    const assetPath = path.join(process.cwd(), 'public', channel.qrCode.src.replace(/^\//, ''));
    assert.ok(existsSync(assetPath), `Missing QR image asset on disk: ${assetPath}`);
  }
});

test('Default transfer mode selects QR for QR-enabled channels, account for non-QR channels, and cash for On-Hand Cash', () => {
  assert.equal(getDefaultTransferModeForChannel(getPaymentChannelById('GCash')), 'qr');
  assert.equal(getDefaultTransferModeForChannel(getPaymentChannelById('BPI')), 'qr');
  assert.equal(getDefaultTransferModeForChannel(getPaymentChannelById('BDO')), 'qr');
  assert.equal(getDefaultTransferModeForChannel(getPaymentChannelById('Maya')), 'account');
  assert.equal(getDefaultTransferModeForChannel(getPaymentChannelById('Metrobank')), 'account');
  assert.equal(getDefaultTransferModeForChannel(getPaymentChannelById('On-Hand Cash')), 'cash');
  assert.ok(PAYMENT_CHANNELS.length >= 8);
});

test('Payment proof screenshot is strictly required and validates MIME type and size', () => {
  const missingResult = validateDownpaymentSubmission({
    method: 'GCash',
    senderName: 'Juan Dela Cruz',
    referenceNumber: '901234567890',
    receiptFileName: '',
    receiptMimeType: '',
    receiptByteSize: 0,
    hasReceiptFile: false,
    agreedToTerms: true,
  });
  assert.equal(missingResult.valid, false);
  assert.equal(missingResult.field, 'receipt');
  assert.match(missingResult.message, /screenshot is required/i);

  const pdfError = validatePaymentProofFileMeta({
    name: 'receipt.pdf',
    type: 'application/pdf',
    size: 120_000,
  });
  assert.match(pdfError, /PNG, JPG, or WebP/i);

  const oversizedError = validatePaymentProofFileMeta({
    name: 'huge.png',
    type: 'image/png',
    size: PAYMENT_PROOF_MAX_BYTES + 1,
  });
  assert.match(oversizedError, /5 MB/i);

  const validSubmission = validateDownpaymentSubmission({
    method: 'BPI',
    senderName: 'Maria Santos',
    referenceNumber: 'BPI-2026-991042',
    receiptFileName: 'bpi-transfer-proof.png',
    receiptMimeType: 'image/png',
    receiptByteSize: 245_000,
    hasReceiptFile: true,
    agreedToTerms: true,
  });
  assert.equal(validSubmission.valid, true);
  assert.equal(formatPaymentProofSize(245_000), '239 KB');
});

test('Server magic-byte signature validation accepts genuine PNG, JPEG, and WebP headers and rejects forged files', () => {
  const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const jpegHeader = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00]);
  const webpHeader = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
  ]);
  const fakeHeader = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]); // %PDF-1.7

  assert.equal(hasValidPaymentProofSignature(pngHeader, 'image/png'), true);
  assert.equal(hasValidPaymentProofSignature(jpegHeader, 'image/jpeg'), true);
  assert.equal(hasValidPaymentProofSignature(webpHeader, 'image/webp'), true);
  assert.equal(hasValidPaymentProofSignature(fakeHeader, 'image/png'), false);
  assert.equal(hasValidPaymentProofSignature(fakeHeader, 'image/jpeg'), false);
});
