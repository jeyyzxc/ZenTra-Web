import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { assertNoPublicSecrets, databaseUrl, verifyHostedEnvironment } from './env';
import { attachmentPath } from './attachment-path';
import { canPreview, checkSubmittedAttachment, previewCookie } from './attachment-access';
import { imageResponse } from './attachment-response';
import { boundedSubmission } from './submission-body';
import { PaymentProofError, storePaymentProofScreenshot } from './payment-proof-storage';
import { readAttachment } from './private-storage';
import { PAYMENT_PROOF_MAX_BYTES } from '@/config/payment-channels';

const ref = 'abcdefghijklmnopqrst';
const origin = 'https://booking.example.test';
const config = {
  VERCEL: '1',
  AUTH_URL: origin,
  NEXT_PUBLIC_APP_URL: origin,
  AUTH_SECRET: randomUUID(),
  SUPABASE_URL: 'https://' + ref + '.supabase.co',
  SUPABASE_SECRET_KEY: 'sb_secret_' + randomUUID(),
  POSTGRES_PRISMA_URL:
    'postgres://postgres.' +
    ref +
    ':test@aws-0-region.pooler.supabase.com:6543/postgres?sslmode=require',
};

test('hosted environment binds TLS database, storage, canonical origin and server-only credentials', () => {
  assert.doesNotThrow(() => verifyHostedEnvironment(config));
  assert.equal(databaseUrl(config), config.POSTGRES_PRISMA_URL);
  for (const overrides of [
    { DATABASE_URL: 'postgres://localhost/old' },
    { DATABASE_URL: config.POSTGRES_PRISMA_URL.replace('require', 'disable') },
    { DATABASE_URL: config.POSTGRES_PRISMA_URL + '&ssl=false' },
    { SUPABASE_URL: 'https://otherprojectotherpro.supabase.co' },
    { ADMIN_LOCAL_ACCESS_ENABLED: 'true' },
    { DEVELOPER_LOCAL_ACCESS_ENABLED: 'true' },
    { NEXT_PUBLIC_APP_URL: 'http://booking.example.test' },
    { AUTH_SECRET: '' },
    { SUPABASE_SECRET_KEY: '' },
    { SUPABASE_URL: config.SUPABASE_URL + '.example.test' },
  ])
    assert.throws(() => verifyHostedEnvironment({ ...config, ...overrides }));
  assert.throws(() => assertNoPublicSecrets({ ...config, NEXT_PUBLIC_HINT: config.AUTH_SECRET }));
  assert.throws(() => assertNoPublicSecrets({ NEXT_PUBLIC_DATABASE_URL: 'unsafe' }));
  assert.doesNotThrow(() =>
    assertNoPublicSecrets({ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example' }),
  );
});

test('private storage refuses public or shared buckets, never exposes a key and never falls back on failure', async (t) => {
  const env = { ...process.env };
  t.after(() => {
    process.env = env;
  });
  Object.assign(process.env, config, {
    NODE_ENV: 'test',
    SUPABASE_PAYMENT_PROOFS_BUCKET: 'payment-proofs',
    SUPABASE_TESTIMONY_PHOTOS_BUCKET: 'testimony-photos',
  });
  const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const input = {
    file: new File([bytes], 'original.html', { type: 'image/png' }),
    bookingReference: 'private-name',
  };
  let isPublic = true;
  let writes = 0;
  let unavailable = false;
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    assert.equal(options.redirect, 'error');
    assert.equal(options.cache, 'no-store');
    const headers = new Headers(options.headers);
    assert.equal(headers.get('apikey'), config.SUPABASE_SECRET_KEY);
    assert.ok(!headers.has('authorization'));
    assert.ok(!url.includes(config.SUPABASE_SECRET_KEY));
    if (url.includes('/bucket/')) return Response.json({ id: 'payment-proofs', public: isPublic });
    if (options.method === 'POST') {
      writes++;
      return new Response(null, { status: unavailable ? 503 : 200 });
    }
    assert.ok(url.includes('/object/authenticated/'));
    return new Response(bytes);
  });
  await assert.rejects(storePaymentProofScreenshot(input), PaymentProofError);
  assert.equal(writes, 0);
  isPublic = false;
  const stored = await storePaymentProofScreenshot(input);
  assert.equal(stored.provider, 'supabase');
  assert.equal(attachmentPath(stored.accessUrl, 'payment-proofs'), stored.accessUrl);
  assert.doesNotMatch(stored.accessUrl, /original|private-name|supabase|html/);
  const name = stored.objectPath.split('/')[1];
  const response = imageResponse(name, await readAttachment('payment-proofs', name));
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control') || '', /private, no-store/);
  assert.equal(imageResponse(name, new Uint8Array([0])).status, 404);
  unavailable = true;
  await assert.rejects(storePaymentProofScreenshot(input), { status: 503 });
  process.env.SUPABASE_PAYMENT_PROOFS_BUCKET = 'testimony-photos';
  await assert.rejects(storePaymentProofScreenshot(input), { status: 503 });
  assert.equal(writes, 2);
});

test('a preview is specific to its browser, category, filename and 30-minute window', () => {
  const path = ['', 'api', 'attachments', 'payment-proofs', randomUUID() + '.jpg'].join('/');
  const now = Date.now();
  const cookie = previewCookie(path, now);
  assert.match(cookie, /HttpOnly; SameSite=Strict/);
  const request = new Request(origin, { headers: { cookie: cookie.split(';')[0] } });
  assert.ok(canPreview(request, path, now));
  assert.ok(!canPreview(new Request(origin), path, now));
  assert.ok(!canPreview(request, path, now + 1800000));
  assert.ok(!canPreview(request, path.replace('jpg', 'png'), now));
  assert.ok(!canPreview(request, path.replace('payment-proofs', 'visitor-photos'), now));
  const action = { type: 'submit_direct_booking', value: JSON.stringify({ proofUrl: path }) };
  assert.doesNotThrow(() => checkSubmittedAttachment(request, action));
  assert.throws(() => checkSubmittedAttachment(new Request(origin), action));
  for (const invalid of [
    'https://elsewhere.example.test/image',
    path + '?key=1',
    path + '/..',
    path.replace('jpg', 'svg'),
  ]) {
    assert.equal(attachmentPath(invalid, 'payment-proofs'), '');
    assert.throws(() =>
      checkSubmittedAttachment(request, {
        ...action,
        value: JSON.stringify({ proofUrl: invalid }),
      }),
    );
  }
});

test('submissions reject cross-site, extra files and large bodies before form processing', async () => {
  const json = (body: string, from = origin) =>
    new Request(origin, {
      method: 'POST',
      body,
      headers: { origin: from, 'Content-Type': 'application/json' },
    });
  await assert.rejects(boundedSubmission(json('{}', 'https://other.example.test'), []), {
    status: 403,
  });
  await assert.rejects(boundedSubmission(json('a'.repeat(65537)), []), { status: 413 });
  const form = new FormData();
  form.append('photo', new File(['example'], 'example.png'));
  const upload = () => new Request(origin, { method: 'POST', body: form, headers: { origin } });
  assert.ok((await boundedSubmission(upload(), ['photo'])) instanceof FormData);
  form.append('photo', new File(['extra'], 'extra.png'));
  await assert.rejects(boundedSubmission(upload(), ['photo']), { status: 400 });
  assert.equal(PAYMENT_PROOF_MAX_BYTES, 4194304);
});
