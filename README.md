# ZenTra Web

**ZenTra Web** is the unified web platform for **Zion Events Place** (San Pedro, Laguna). Built with Next.js App Router, React, TypeScript, and PostgreSQL, it brings together public venue discovery, live schedule checking, event booking, virtual reception, and private operational workspaces in one modular application.

---

## What the System Is About

Zion Events Place hosts **one exclusive event per day** across its signature spaces (**Selah Hall**, **The Garden Hall**, and **The Pool & Scenic Grounds**) for **Weddings**, **Debuts**, **Birthdays**, **Christenings**, **Christmas Parties**, **Gender Reveals**, and **Venue Only** rentals.

ZenTra Web serves four strictly isolated surfaces:

| Surface                     | Audience             | Role                                                                                                     |
| --------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------- |
| **Public Client Website**   | Prospective clients  | Venue showcase, interactive audio package flipbooks, live schedule calendar, and the `/booking` hub.     |
| **Zeni Virtual Concierge**  | Public visitors      | Guided receptionist grounded exclusively in published venue, FAQ, and package data.                      |
| **Staff Admin Workspace**   | Authorized staff     | Authenticated portal for bookings, payment verification, contracts, calendar holds, inquiries & reports. |
| **Developer Control Panel** | Authorized operators | Independently restricted control plane (disabled by default) for content publishing and system health.   |

---

## End-to-End System Process Flow

```text
Explore Venue & Live Calendar ──▶ Ask Zeni (Optional) ──▶ Submit via /booking
                                                                  │
   ┌──────────────────────────────┬───────────────────────────────┴──────────────────────────────┐
   ▼                              ▼                                                              ▼
Event Booking (5 steps)     Ocular Visit (3 steps)                                        Event Inquiry (5 steps)
Pick occasion, date,        Pick an open visiting slot                                    Share custom event needs
package & upload proof      & receive appointment pass                                    for a tailored staff quote
   │                              │                                                              │
   └──────────────────────────────┴───────────────────────────────┬──────────────────────────────┘
                                                                  ▼
                                               Staff Review, Payment Verification &
                                            Exclusive Date Lock (Syncs Public Calendar)
```

1. **Discover Spaces & Packages**
   Visitors explore the homepage (`/`), facilities, gallery, testimonies, FAQs, and dedicated event pages (`/events/*`), where each occasion features an interactive package flipbook with realistic page-turn audio and upfront inclusions.
2. **Check Live Availability**
   The unified **Zion Calendar** (synchronized across the Homepage, Zeni Concierge, and `/booking`) displays live venue availability from the current year through three years ahead. Past dates, public holidays, confirmed bookings, pending reservations, and venue-blocked dates are automatically disabled without exposing private client details.
3. **Get Guided Help via Zeni (Optional)**
   Visitors can ask **Zeni** about spaces, packages, availability, or venue policies, use inline availability widgets, escalate a consented inquiry to staff, or jump straight into `/booking` with their details prefilled.
4. **Book, Schedule a Visit, or Inquire (`/booking`)**
   - **Event Booking (5 steps):** Guided by bespoke package-themed progress animations (with a wave indicator for _Venue Only_), clients choose their event type, theme or Venue Only rental, guest count, live date, and package/add-ons, upload downpayment proof for review, and receive a printable Official Booking Receipt.
   - **Ocular Visit (3 steps):** Clients reserve an appointment within official visiting hours (`Tue–Sat 10:00 AM–6:00 PM`, `Sun 2:00 PM–6:00 PM`; closed Mondays) and receive an appointment pass.
   - **Event Inquiry (5 steps):** Clients submit custom event specifications directly to the staff queue.
5. **Staff Verification & Event Preparation**
   Authorized staff review incoming inquiries and payment proofs in the private admin workspace, verify payments, confirm exclusive event dates (immediately updating the public calendar), manage contracts and settlement milestones, and track analytics.
6. **Controlled Content & Knowledge Updates**
   Published FAQs, public venue pages, and approved workflow integrations are maintained through structured review and publication controls so unpublished drafts and internal data never appear on the public site.

---

## Architecture & Tech Stack

- **Stack:** Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS 4 + centralized design tokens (`styles/tokens.css`), PostgreSQL, Prisma 7, Framer Motion, and Zod.
- **Project Layout:**
  - `app/` — App Router pages, layouts, and server route handlers (route-local modules live in private `_folders`).
  - `components/` — Reusable UI grouped by domain (`client`, `events`, `chatbot`, `admin`, `developer`, `layout`, `shared`).
  - `services/` — Server-only business logic (`import 'server-only'`) isolated from browser bundles.
  - `lib/` & `config/` — Shared validation, helpers, and static public configuration.
  - `styles/` — Design tokens (`tokens.css`) and layout primitives (`primitives.css`).
  - `prisma/` — Database schema definitions and additive SQL contracts.
  - `docs/` — Architecture and engineering standards.

---

## Local Development

### Prerequisites

- **Node.js `22.x`** and npm
- **PostgreSQL** database

### Setup

1. Install dependencies:

   ```bash
   npm ci
   ```

2. Create a local environment file from [`.env.example`](.env.example) as `.env.local` and supply your private local values. Keep `.env.local` out of version control and never expose server credentials to client code.
3. Generate the Prisma client:

   ```bash
   npm run db:generate
   ```

4. Start the local server (pinned to port **`3001`**):

   ```bash
   npm run dev
   ```

   Open `http://localhost:3001`.

### Common Commands

| Command                         | Purpose                                                                      |
| ------------------------------- | ---------------------------------------------------------------------------- |
| `npm run dev`                   | Start the local development server on port `3001`.                           |
| `npm run build` / `npm start`   | Build and serve the production application on port `3001`.                   |
| `npm run format`                | Format source files with Prettier.                                           |
| `npm run check:design`          | Verify design token and contrast rules.                                      |
| `npm run check:client-boundary` | Verify strict isolation between public, staff, and developer modules.        |
| `npm run typecheck`             | Run strict TypeScript type checking.                                         |
| `npm run lint`                  | Run ESLint and accessibility checks with zero warnings allowed.              |
| `npm test`                      | Run automated unit and isolated integration tests.                           |
| `npm run verify`                | Run the full formatting, design, boundary, hygiene, lint, test & build gate. |

---

## Security, Privacy & Standards

- **Workspace Isolation:** Public, staff, and developer workspaces enforce independent access controls and strict server/client module boundaries.
- **Data Protection:** Sensitive uploads, visitor sessions, and operational records are isolated server-side; public endpoints expose only visitor-safe data and never leak private identities, credentials, or internal infrastructure details.
- **Design & Accessibility:** Built around [`styles/tokens.css`](styles/tokens.css) and WCAG 2.2 AA standards (semantic markup, keyboard navigation, responsive mobile reflow, and reduced-motion support).

## Further Reading

- [`docs/architecture.md`](docs/architecture.md) — Layer boundaries and dependency rules.
- [`docs/design-standard.md`](docs/design-standard.md) — Visual design system and accessibility standards.
- [`AGENTS.md`](AGENTS.md) — Engineering and verification guidelines.
