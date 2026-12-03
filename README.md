# ZenTra Web

ZenTra Web serves the Zion Events Place public website and its authenticated staff and developer workspaces.

## Application surfaces

- The public website includes venue and package browsing, managed content, testimonials, and `/booking` for event requests, ocular visits, and inquiries. Visitors can submit payment proof for review through the booking flow.
- **Ask Zion** is the visitor-facing receptionist. See [the chatbot guide](docs/chatbot.md).
- `/admin` is the authenticated staff workspace for bookings, payments, contracts, and operations. See [the admin guide](docs/admin-panel.md).
- `/developer` is the separately authenticated Command Center for connections, approved n8n workflows, task templates, knowledge, and published content. See [developer setup and production ingress](docs/developer-panel.md).

Run `npm run check:client-boundary` to verify the separation.

The application follows the architecture and dependency rules in [`docs/architecture.md`](docs/architecture.md). Run `npm run check:hygiene` to enforce its filesystem conventions.

## Local setup

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env.local` and provide the client runtime values.
3. Generate the Prisma client with `npm run db:generate`.
4. Start the app with `npm run dev`, then open `http://localhost:3001`.

Zentra Web uses port **3001** for both `npm run dev` and `npm start` (after a production build). Keep `NEXT_PUBLIC_APP_URL`, `AUTH_URL`, and the local `DEVELOPER_ORIGIN` set to `http://localhost:3001`. The admin panel is at `http://localhost:3001/admin`.

`prisma/` contains the application schemas and the additive SQL contracts for staff operations, developer operations, and the receptionist. See the panel guides for environment setup and schema installation.

## Verification

The [design and engineering standard](docs/design-standard.md) and `AGENTS.md` govern the current system and all future updates. Shared design tokens live in `styles/tokens.css`. Use `npm run format` before verification; `npm run format:check` and `npm run check:design` enforce source consistency and prevent new visual exceptions. See [the change log](docs/design-change-log.md) for verified scope and remaining review work.

- `npm run check:client-boundary` checks forbidden panel paths/imports and missing static media references.
- `npm run check:hygiene` checks the standard project layout and rejects tracked generated artifacts.
- `npm run typecheck` validates TypeScript.
- `npm run test` checks retired feature boundaries and discovers colocated test files across the application, including booking, chatbot, admin, developer, and orchestration tests.
- `npm run test:chatbot` verifies visitor answers, request validation, and public-source boundaries in an isolated test database.
- `npm run lint` runs Next.js, accessibility, and dependency-boundary rules with zero warnings allowed.
- `npm run build` creates the production bundle.
- `npm run verify` runs the full sequence.
