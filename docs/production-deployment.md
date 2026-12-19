# Production deployment (Vercel + Supabase)

The production target is the existing Vercel `zentraeventsplace` project and the
Supabase `zentraeventsplace` project (`qplpkoolpximvfuzmska`). Do not replace the
local development database or connect a second PostgreSQL provider.

## Fresh database

1. In the target Supabase project, inspect the public schema and confirm it is
   empty. Apply `prisma/production-baseline.sql` as the database owner using the
   SQL editor or direct/session connection, then apply `prisma/production-catalog.sql`.
   Both scripts reject nonempty targets and are transactional. The baseline is
   generated from `prisma/schema.prisma`, the administrative constraints, and
   the developer and receptionist SQL contracts. It excludes retired database
   models; the active schema does not require pgvector or any additional
   PostgreSQL extension. Do not run `prisma db push` against the production
   database to initialize it: it would omit the custom constraints and separate
   panel tables.
2. Verify all 44 application tables have row-level security, and anonymous and
   authenticated Data API roles cannot read or write application tables. The
   server uses PostgreSQL directly. The catalog should contain seven categories,
   13 packages, 13 current published versions, and 180 inclusions. Every other
   application table starts empty. No local accounts, bookings, inquiries, logs,
   settings, sessions, or private uploads are imported.
3. Provision the initial administrator through the reviewed application account
   process, with a fresh strong password, forced password change, and the
   `SUPERADMIN` role. Never copy a password hash from development or install a
   default account. The developer workspace requires its separate MFA and
   private-gateway setup described in `docs/developer-panel.md`.

Use the isolated schema test to validate the SQL before applying it:

```sh
node --test scripts/production-bootstrap.test.mjs
```

## Runtime environment

Add the following to the target Vercel project's **Production** environment.
Use distinct credentials and a distinct database for previews; do not point
unreviewed preview deployments at customer data. The Supabase integration can
supply `POSTGRES_PRISMA_URL` or `POSTGRES_URL` when `DATABASE_URL` is absent.
All three runtime pools use the same precedence. Prisma schema operations use
`DIRECT_URL`, then `POSTGRES_URL_NON_POOLING`, then `DATABASE_URL`.
Keep direct credentials in the migration environment. Configure credentials only
in trusted secret settings, never in Git, issue comments, screenshots or chat.
Vercel builds require the database and storage to reference the same project
and an explicit `sslmode=require` or `sslmode=verify-full`. Do not bypass
certificate verification. The two app origins must be identical HTTPS origins.

| Variable                           | Value / purpose                                               |
| ---------------------------------- | ------------------------------------------------------------- |
| `DATABASE_URL`                     | Supabase transaction pooler, TLS, percent-encoded credentials |
| `DIRECT_URL`                       | Supabase direct or session connection for schema operations   |
| `SUPABASE_URL`                     | `https://qplpkoolpximvfuzmska.supabase.co`                    |
| `SUPABASE_SECRET_KEY`              | Target project's server-only storage credential               |
| `SUPABASE_TESTIMONY_PHOTOS_BUCKET` | `testimony-photos`                                            |
| `SUPABASE_PAYMENT_PROOFS_BUCKET`   | Dedicated private bucket, not the testimony bucket            |
| `AUTH_SECRET`                      | Unique cryptographically random secret of at least 32 bytes   |
| `AUTH_URL`                         | Canonical HTTPS Vercel production origin                      |
| `NEXT_PUBLIC_APP_URL`              | Same canonical HTTPS origin                                   |
| `DEPLOYMENT_ENV`                   | `production`                                                  |
| `ADMIN_LOCAL_ACCESS_ENABLED`       | `false`                                                       |
| `DEVELOPER_LOCAL_ACCESS_ENABLED`   | `false`                                                       |
| `DEVELOPER_PANEL_ENABLED`          | `false` until the private gateway and MFA are verified        |
| `N8N_WEBHOOK_ENABLED`              | `false` until the HTTPS webhook and secrets are verified      |

Optional notification delivery and receptionist workflows must be configured
with their own production secrets and HTTPS endpoints. Queued delivery is not
evidence of successful email delivery. Secret values must never use the
`NEXT_PUBLIC_` prefix. Do not upload or reuse the local `.env.local` file.

If health returns 503 with the schema present, check the effective inquiry
notification setting (the developer override takes precedence). Enabling it
requires both `N8N_INQUIRY_WEBHOOK_URL` and `N8N_WEBHOOK_SECRET`. Configure
these in the relevant environment and restart or redeploy. If delivery is
intentionally out of scope, leave the feature disabled and document that
notifications are not being sent. Never treat a 200 response alone as proof of
delivery.

## Build and release gates

- Use Node.js 22 and the committed npm lockfile. Run `npm ci`, which also runs
  Prisma client generation, followed by `npm run verify` and `npm audit`.
- Verify the Git revision and reviewed source. Vercel's failed deployment on
  `copilot/fix-verify-job-failure` reports `DATABASE_URL is not configured` while
  collecting the administrator notifications route. Configure the environment
  before retrying; a green local build is not a live deployment.
- Create **private** `payment-proofs` and `testimony-photos` buckets with no
  anonymous or authenticated client policies, restricted to PNG/JPEG/WebP and
  4 MiB. The server checks bucket privacy before each operation. Missing,
  shared or public storage fails closed. Only local development with a loopback
  database uses the ignored `.private-uploads` directory. Never publish or sync it.
- The application limits each upload to one 4 MiB image, with 64 KiB for the
  surrounding form, under Vercel's default 4.5 MB body limit. Production previews
  require a 30-minute, path-bound HttpOnly cookie or an active administrator.
  Testimony photos require a published, visible record or an administrator.
  Check access after expiry, logout, revocation and unpublishing. Audit historical
  public object URLs separately: making this change cannot recall past copies.
- Require `/api/health` to return HTTP 200 on the target. The hosted endpoint
  checks 12 core tables, RLS, public-role grants, bucket privacy and enabled
  notification configuration; it does not test actual delivery or writes.
  Configure shared request throttling at ingress in addition to process budgets.
  Run the postbuild secret comparison and enable repository secret scanning.
  Rotate any previously exposed credentials; this scan only detects exact matches.
- Test the preview health endpoint, public catalog, inquiry/booking/ocular
  submission, authenticated administration, role denial, storage and signed
  retrieval, notification delivery, and receptionist persistence. Verify the
  developer gateway separately. Promote only after these checks pass.

References: [Prisma on Supabase](https://supabase.com/docs/guides/database/prisma),
[database connections](https://supabase.com/docs/guides/database/connecting-to-postgres),
[Vercel integration](https://supabase.com/docs/guides/integrations/vercel-preview-branches),
[private storage buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals),
and [Vercel function limits](https://vercel.com/docs/functions/limitations).
