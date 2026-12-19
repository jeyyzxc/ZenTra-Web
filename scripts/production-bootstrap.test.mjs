import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

test('production baseline bootstraps only the published catalog and denies public table access', async () => {
  const db = new PGlite();
  await db.waitReady;
  try {
    await db.exec('CREATE SCHEMA extensions; CREATE ROLE anon; CREATE ROLE authenticated;');
    const schema = readFileSync(
      new URL('../prisma/production-baseline.sql', import.meta.url),
      'utf8',
    );
    const seed = readFileSync(new URL('../prisma/production-catalog.sql', import.meta.url), 'utf8');
    await db.exec(schema);
    await db.exec(seed);
    const tables = await db.query(`SELECT c.relname FROM pg_class AS c
      JOIN pg_namespace AS n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r'`);
    assert.equal(tables.rows.length, 44);
    const insecure = await db.query(`SELECT c.relname FROM pg_class AS c
      JOIN pg_namespace AS n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r'
        AND (NOT c.relrowsecurity OR has_table_privilege('anon', c.oid, 'SELECT')
          OR has_table_privilege('authenticated', c.oid, 'SELECT'))`);
    assert.deepEqual(insecure.rows, []);
    const counts = await db.query(`SELECT
      (SELECT COUNT(*)::int FROM event_categories) AS categories,
      (SELECT COUNT(*)::int FROM packages) AS packages,
      (SELECT COUNT(*)::int FROM package_inclusions) AS inclusions,
      (SELECT COUNT(*)::int FROM package_versions) AS versions`);
    assert.deepEqual(counts.rows, [{ categories: 7, packages: 13, inclusions: 180, versions: 13 }]);
    const seededTables = new Set([
      'event_categories',
      'packages',
      'package_inclusions',
      'package_versions',
    ]);
    for (const { relname } of tables.rows) {
      if (seededTables.has(relname)) continue;
      const table = relname.replaceAll('"', '""');
      const result = await db.query(`SELECT COUNT(*)::int AS count FROM public."${table}"`);
      assert.equal(result.rows[0].count, 0, `${relname} contains unexpected data`);
    }
    const unpublished = await db.query(`SELECT p.id FROM packages p
      LEFT JOIN package_versions v ON v.package_id = p.id AND v.version_number = p.current_version
      WHERE p.status != 'active' OR NOT p.client_visible OR v.id IS NULL
        OR p.internal_notes IS NOT NULL OR p.created_by IS NOT NULL OR v.created_by IS NOT NULL`);
    assert.deepEqual(unpublished.rows, []);
    await assert.rejects(db.exec(schema), /Bootstrap requires an empty public schema/);
    await db.exec('ROLLBACK');
    await assert.rejects(db.exec(seed), /Seed requires an empty catalog/);
    await db.exec('ROLLBACK');
  } finally {
    await db.close();
  }
});
