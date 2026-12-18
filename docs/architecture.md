# ZenTra Web architecture

ZenTra Web uses the Next.js 16 App Router and a backend-for-frontend API layer for public visitors, staff, and developers.

## Layers

- `app/` contains routes, layouts, error boundaries, and route handlers. Route-specific implementation files live in underscore-prefixed private folders such as `_components` and `_providers`.
- `components/` contains reusable presentation components grouped by client feature, event packages, public content, layout, and shared primitives.
- `services/` contains server-side domain workflows and integrations. Service entry points are marked `server-only` so they cannot enter browser bundles.
- `lib/` contains shared infrastructure, validation, data access, and small framework-independent helpers.
- `config/` contains static application and brand configuration.
- `public/` contains published media and static assets, including booking payment instructions under `public/images/booking/`.
- `prisma/` contains the Prisma schemas and additive SQL contracts. Treat schema installers as operational entry points.
- `scripts/` contains repository checks, test discovery, and local operational commands.

## Dependency direction

Routes may depend on components, services, lib, and config. Components may depend on other components, public-safe lib helpers, and config. Server services may depend on lib and config. Browser components must never import database, environment, or server service modules.

## Feature boundaries

- **Public website and booking.** Public endpoints live under `app/api/client/`, with operational health at `app/api/health/`. `/booking` handles event requests, ocular visits, and inquiries. Booking page options and URL/chat prefill handling live under `app/booking/_components/`. The payment-proof endpoint accepts uploads for review. The retired `/book`, `/booking-receipt`, `/payment`, and old public booking APIs are covered by the legacy guard.
- **Staff workspace.** `app/admin/` and `components/admin/` contain the staff interface. `app/api/admin/` and `app/api/auth/` enforce the HTTP and authentication boundaries. `services/admin/` holds query dispatch and server workflows for bookings, receipts, contracts, profile, venue policy, notifications, and testimonial moderation. `lib/admin/` holds shared admin contracts, authorization, validation, and infrastructure. The admin API and Zena use the same command entry point. See [the admin implementation and feedback guide](admin-panel.md).

The independently authenticated developer control plane lives in `app/developer/`, `app/api/developer/`, `components/developer/`, `lib/developer/`, and `services/developer/`. Its accounts, sessions, MFA secrets, source revisions and audit records use the additive schema in `prisma/developer.sql`; administrator roles do not grant developer access. The panel follows the old Command Center feature groups, with controlled n8n integrations and a scoped published-knowledge feed. Server-only PostgreSQL access is isolated from Prisma development query logging. See [developer provisioning, production ingress and integration contracts](developer-panel.md).

**Zeni**, the visitor receptionist, uses `components/chatbot/`, `lib/chatbot/`, `services/chatbot/`, and `/api/client/chatbot`. It answers from published sources and stores conversation details separately from staff and developer accounts. A server-only projection in `services/orchestration/receptionist-calendar.ts` reads a confirmed-conflict marker for a venue and time window. See [the receptionist's source, privacy, and operation contract](chatbot.md).

Receptionist booking, reschedule, and cancellation calls use the signed adapter in `services/orchestration/receptionist-booking.*` and require an authoritative operational backend. `services/orchestration/workflows/` holds versioned n8n definitions. Activation and credentials are managed separately.

## Maintenance rules

The [design and engineering standard](design-standard.md) applies to the existing system and all future changes. Shared visual foundations live in `styles/tokens.css` and `styles/primitives.css`; licensed local font assets live in `app/_fonts/`.

- Keep routable files named according to App Router conventions.
- Put route-local implementation details in underscore-prefixed private folders.
- Keep reusable UI outside `app/` in `components/`.
- Mark database, secret, and server integration entry points with `import 'server-only'`.
- Colocate automated tests as `*.test.*` in the appropriate source directory. `npm test` runs the retired-feature guard and discovers tests in `app/`, `components/`, `config/`, `lib/`, `scripts/`, and `services/`. Admin, chatbot, and developer integration tests use isolated PostgreSQL fixtures.
- Before retiring a file, check source imports, framework conventions, scripts, static URLs, and operator or content-managed references. A missing source reference alone cannot establish whether a public asset is unused.
- Do not commit `.next`, alternate build directories, TypeScript build metadata, logs, backups, or runtime uploads.
- Run `npm run verify` before release.
