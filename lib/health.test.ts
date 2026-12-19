import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createServer, LogLevel } from 'pglite-server';

test('readiness requires a real schema, restricted roles, and private storage on hosted deployments', async (t) => {
  const db = new PGlite();
  await db.waitReady;
  await db.exec('CREATE SCHEMA extensions; CREATE ROLE anon; CREATE ROLE authenticated;');
  const server = createServer(db, { logLevel: LogLevel.Error });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const env = { ...process.env };
  Object.assign(process.env, {
    NODE_ENV: 'test',
    VERCEL: '0',
    DATABASE_URL: 'postgres://postgres@127.0.0.1:' + address.port + '/postgres',
    SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
    SUPABASE_SECRET_KEY: 'sb_secret_' + randomUUID(),
    SUPABASE_PAYMENT_PROOFS_BUCKET: 'payment-proofs',
    SUPABASE_TESTIMONY_PHOTOS_BUCKET: 'testimony-photos',
    N8N_WEBHOOK_ENABLED: 'false',
  });
  const { GET } = await import('../app/api/health/route');
  const { prisma } = await import('./prisma');
  const { developerDb } = await import('./developer/db');
  let isPublic = false;
  t.mock.method(globalThis, 'fetch', async (url: string) =>
    Response.json({ id: url.split('/').at(-1), public: isPublic }),
  );
  try {
    assert.equal((await GET()).status, 503);
    await db.exec(readFileSync('prisma/production-baseline.sql', 'utf8'));
    await db.exec(readFileSync('prisma/production-catalog.sql', 'utf8'));
    process.env.VERCEL = '1';
    const ok = await GET();
    assert.equal(ok.status, 200);
    assert.deepEqual(Object.keys(await ok.json()).sort(), [
      'checkedAt',
      'ready',
      'service',
      'status',
    ]);
    isPublic = true;
    assert.equal((await GET()).status, 503);
    isPublic = false;
    await db.exec('GRANT SELECT ON inquiries TO anon');
    assert.equal((await GET()).status, 503);
    await db.exec(
      'REVOKE SELECT ON inquiries FROM anon; ALTER TABLE sessions DISABLE ROW LEVEL SECURITY',
    );
    assert.equal((await GET()).status, 503);
  } finally {
    process.env = env;
    await prisma.$disconnect();
    await developerDb.end();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await db.close();
  }
});
