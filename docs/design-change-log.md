# Design change log

## 18 December 2026 — Protect application credentials and client attachments

Task: review the project and safeguard configuration, API submissions and private images while preserving the existing panels.

- Updated the 4 MB file hints and validation in the home calendar guide, booking alternate and post-review flows, and both chat booking widgets. The testimony image skips optimization so publication is rechecked. AdminOverviewSections uses the existing secondary link style to open validated payment/visitor attachments in a new tab. No token, palette, type, layout system or motion changes.
- Related implementation: `lib/attachment-*`, `lib/private-storage.ts`, `lib/submission-body.ts`, the upload, inquiry, testimony and chatbot handlers, admin access checks on attachment routes, shared environment and health checks, and `scripts/check-public-output.mjs`.
- Local verification: format and verify passed (159 tests, 49 contrast checks, lint, type checks and production build). No matching configured secrets in 367 browser assets/prerendered files. The three former public proof paths returned 404 without authentication. Health correctly reported incomplete local webhook configuration.
- In-browser review: booking and ocular visit entry at 1280 and 320 CSS pixels had no horizontal document overflow. Space selected the visit flow; Enter opened the date picker with a visible outline and Escape returned focus. At 320 pixels the chat greeting overlapped part of the open calendar; follow-up belongs to the client and receptionist owners.
- Not verified visually: authenticated links, later upload steps, all success/error states, themes, reduced motion, 200% text scaling, 400% zoom and assistive technology. Cloud storage and delivery were not exercised. Security tests use an isolated database and simulated bucket responses.

## 11 December 2026 — All-Events Booking Guide Rewrite & Direct Step-Tap Cleanup on Homepage Calendar

User task: Remove the `Back` and `Next` buttons from the homepage Booking Guide (since visitors can tap/click each numbered step directly), and rebuild the guide content so it accurately covers every event type and workflow in Zion’s system rather than focusing only on weddings.

Affected files:

- `components/client/HomeCalendarSection.tsx`, `components/client/HomeCalendarSection.module.css`: removed the redundant `Back`/`Next` buttons and unused `.stepNavGroup`/`.stepNavBtn` CSS rules; rewrote all 5 roadmap steps (`01`–`05`) against `config/official-packages.ts`, `lib/booking/booking-constants.ts`, `config/payment-channels.ts`, `config/terms.ts`, and `config/policies.ts` to accurately reflect all 7 supported event types (`Weddings`, `Debuts`, `Birthdays`, `Christenings`, `Christmas Parties`, `Gender Reveals`, `Venue Only`), all 3 client flows (`Event Booking`, `Ocular Visit`, `Event Inquiry`), exact downpayment rates (`30%` all-in packages, `50%` Venue Only), all official payment channels (`GCash`, `BPI`, `BDO` InstaPay QR, `Maya`, `GoTyme`, `Metrobank`, `UnionBank`, and `On-Hand Cash` at Zion Admin), and verified balance/check-out/deposit rules.

Verification actually executed:

- `node --import tsx --test lib/public-calendar.test.ts` (7/7 passed), `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks), `npm run check:client-boundary` (943 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), and `npm run lint` (`eslint . --max-warnings=0`, 0 errors/warnings).

Review limits:

- `npm run build` skipped due to transient Windows sandbox `.next/` `EPERM`; pre-existing unrelated `.codex-spreadsheet-work*` files (`check:hygiene`) and `public/images/payment` (`check-removed-features`) remain untouched; live browser visual/interactive checks across desktop, `320px` mobile, `200%` text scaling / `400%` zoom, keyboard step selection, and reduced motion plus cross-chat design handoffs to Client (`01a1e86c-a06e-7563-ba02-c4eef00d1662`), Receptionist (`01a1e870-2dee-7d41-a2bf-e588153feaff`), Admin (`01a1b015-4221-74e3-9436-578e8066c855`), and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 11 December 2026 — Unified Calendar Control Bar, Custom Minimalist Month/Year Popovers, Clean Gray Unavailable Dates, and Interactive Indicators

User task: Place the left/right navigation arrows alongside both Month and Year pickers inside one unified header container with readable, clean, modern minimalist dropdown choices; remove strikethrough and diagonal lines on unavailable/inaccessible dates so they appear cleanly gray; and rebuild the calendar status indicators to be modern, elegant, structured, readable, responsive, and interactive.

Affected files:

- `components/client/HomeCalendarSection.tsx`, `components/client/HomeCalendarSection.module.css`: replaced separate header controls and OS `<select>` menus with one unified rounded control capsule (`[ < | Month ▾ · Year ▾ | > ]`) featuring accessible custom Month (3×4 grid, past months disabled) and Year (`currentYear`..`currentYear + 3` with `Current` badge and `Check` indicator) popovers with Escape/outside-click dismissal; removed all strikethrough and diagonal hatch lines on unavailable dates so Booked, Holiday, and Admin Hold tiles render in clean solid neutral gray with one crisp centered indicator underneath each date number; and rebuilt the bottom indicator bar into 5 interactive status pills (`Available`, `Inquired`, `Booked`, `Holiday`, `Admin Hold`) with live monthly counts that spotlight matching dates on the grid and display a concise contextual breakdown with a `Clear` reset button.
- `components/client/ZionDatePicker.tsx`: removed `line-through` on blocked gray dates so Book Now date pickers match the homepage calendar’s clean solid-gray unavailable look.

Verification actually executed:

- `node --import tsx --test lib/public-calendar.test.ts` (7/7 passed), `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks), `npm run check:client-boundary` (943 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), and `npm run lint` (`eslint . --max-warnings=0`, 0 errors/warnings).

Review limits:

- `npm run build` skipped due to transient Windows sandbox `.next/` `EPERM`; pre-existing unrelated `.codex-spreadsheet-work*` files (`check:hygiene`) and `public/images/payment` (`check-removed-features`) remain untouched; live browser visual/interactive checks across desktop, `320px` mobile, `200%` text scaling / `400%` zoom, keyboard operation of custom popovers and interactive indicator pills, and reduced motion plus cross-chat design handoffs to Client (`01a1e86c-a06e-7563-ba02-c4eef00d1662`), Receptionist (`01a1e870-2dee-7d41-a2bf-e588153feaff`), Admin (`01a1b015-4221-74e3-9436-578e8066c855`), and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 11 December 2026 — Interactive Start-to-End Booking Guide Map & Unified Homepage Sub-Text on Zion Calendar

User task: Remove the preferred-dates / date-selector interaction from the homepage Zion Calendar and replace it with a clear, direct, accurate interactive step-by-step booking guide/map from start to end, and match the sub-text under `ZION CALENDAR` directly to the other homepage feature sections.

Affected files:

- `components/client/HomeCalendarSection.tsx`, `components/client/HomeCalendarSection.module.css`: removed the preferred-dates (`Ideal`) indicators and date-selection footer so the left pane serves as a pure, uncluttered live availability calendar (left/right arrows, centered Month & Year picker bounded from current year through +3 years, gray hatched + strikethrough + icon-coded inaccessible tiles for Booked, Holiday, and Admin Hold dates, and a single-row legend); added a connected 5-step interactive `Booking Guide` roadmap (`01 Check Date & Plan` → `02 Choose Your Package` → `03 Reserve Your Date` → `04 Verification & Settlement` → `05 Celebrate at Zion`) with clickable step nodes, live progress counter, `Back`/`Next` steppers, and a direct `Book Now` link; and aligned the section sub-text (`mt-2 text-center font-sans text-base text-muted md:text-lg`) directly to `HomeFaqSection` and `HomeContactSection`.

Verification actually executed:

- `node --import tsx --test lib/public-calendar.test.ts` (7/7 passed), `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks), `npm run check:client-boundary` (943 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), and `npm run lint` (`eslint . --max-warnings=0`, 0 errors/warnings).

Review limits:

- `npm run build` skipped due to transient Windows sandbox `.next/` `EPERM`; pre-existing unrelated `.codex-spreadsheet-work*` files (`check:hygiene`) and `public/images/payment` (`check-removed-features`) remain untouched; live browser visual QA across desktop, `320px` mobile, `200%` text scaling / `400%` zoom, keyboard operation, and reduced motion plus cross-chat design handoffs to Client (`01a1e86c-a06e-7563-ba02-c4eef00d1662`), Receptionist (`01a1e870-2dee-7d41-a2bf-e588153feaff`), Admin (`01a1b015-4221-74e3-9436-578e8066c855`), and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 11 December 2026 — Minimal Homepage Zion Calendar Rebuild, Centered Month/Year Controls (3-Year Horizon), and Gray Inaccessible Blocked States

User task: Rebuild the appearance, design, and layout of the homepage calendar by removing unnecessary text, redundant headings, and side-panel clutter; place left/right arrow controls on both sides with an interactive centered Month & Year picker restricted to the current year through three years ahead (blocking past months/years); and automatically lock/gray-out booked events, Philippine holidays, and admin-unavailable dates with clear multi-cue indicators.

Affected files:

- `components/client/HomeCalendarSection.tsx`, `components/client/HomeCalendarSection.module.css`: rebuilt the homepage calendar into one centered, clutter-free card (`max-w-3xl`) featuring a symmetric 3-column header (left `<` arrow, centered interactive Month & Year `<select>` pills with zero redundant heading text, right `>` arrow), strict past-month/past-year lockout and 3-year future ceiling (`currentYear` through `currentYear + 3`), automatically `disabled` neutral-gray hatched + strikethrough + icon-coded (`Ban` booked, `CalendarOff` holiday, `Lock` admin hold) tiles with hover tooltips, a compact single-row legend, and a minimal single-line selection footer linking directly to `/booking?eventDate=...`.
- `lib/public-calendar.ts`, `lib/public-calendar.test.ts`, `services/public-calendar.ts`, `components/client/useLiveZionCalendar.ts`: added `PUBLIC_CALENDAR_MAX_FUTURE_YEARS = 3`, added `'unavailable'` (`unavailableDates`) admin-hold/maintenance support across `AdminBooking` blocks and optional `SystemSetting` blackout dates, expanded the live horizon through `currentYear + 3`, and updated 3-way parity tests.
- `lib/chatbot/concierge-enhancements.ts`, `services/orchestration/receptionist-turn.adapter.ts`, `components/chatbot/ChatCalendarWidget.tsx`, `components/chatbot/ChatFormPrimitives.tsx`, `components/chatbot/ChatBookingJourneyWidget.tsx`, `components/chatbot/ChatInquiryWidgets.tsx`, `components/chatbot/ChatBookingAndVisitWidgets.tsx`, `lib/booking/booking-helpers.ts`, `components/client/ZionDatePicker.tsx`, `app/booking/_components/BookingJourneyClient.tsx`, `app/booking/_components/BookingAlternateFlows.tsx`: aligned Zeni Chatbot and Book Now (`/booking`) date pickers to the exact same `currentYear`..`currentYear + 3` horizon, centered month/year switching, live `unavailableDates` admin holds, and neutral-gray disabled blocked states.

Verification actually executed:

- `node --import tsx --test lib/public-calendar.test.ts` (7/7 passed, including 3-year future horizon, admin holds, and full-month 3-way parity), `node --import tsx --test app/booking/_components/booking-alternate-flows.test.ts` (5/5 passed), `npm run test:chatbot` (83/83 passed across 10 test files), `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks), `npm run check:client-boundary` (943 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), and `npm run lint` (`eslint . --max-warnings=0`, 0 errors/warnings).

Review limits:

- `npm run build` skipped due to transient Windows sandbox `.next/` `EPERM`; pre-existing unrelated `.codex-spreadsheet-work*` files (`check:hygiene`) and `public/images/payment` (`check-removed-features`) remain untouched; live browser visual QA across desktop, `320px` mobile, `200%` text scaling / `400%` zoom, keyboard operation, reduced motion, and live DB blocked-date updates plus cross-chat design handoffs to Client (`01a1e86c-a06e-7563-ba02-c4eef00d1662`), Receptionist (`01a1e870-2dee-7d41-a2bf-e588153feaff`), Admin (`01a1b015-4221-74e3-9436-578e8066c855`), and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 4 December 2026 — Homepage Zion Calendar Rebuild & Full 3-Way Live Calendar Unification (Homepage, Zeni Chatbot, Book Now)

User task: Rebuild the Zion Calendar on the client homepage to remove the top live-status/counts ribbon highlighted in the user's screenshot, and unify the calendars across the Client Homepage, Zeni Chatbot, and Book Now (`/booking`) so all three display the exact same real-time schedule status.

Affected files:

- `lib/public-calendar.ts`, `lib/public-calendar.test.ts`: established one canonical Manila-time status evaluation precedence (`past > booked > holiday > pending/inquired > available`) with shared `LiveZionCalendarSets` / `toLiveZionCalendarSets` helpers and added full-month 3-way parity tests verifying Homepage, Zeni Chatbot, and Book Now match identically with zero synthetic hash bookings/inquiries.
- `services/public-calendar.ts`: expanded `loadLiveZionCalendarSets` / `loadLiveZionCalendarSetsSafe` to read the complete bookable horizon from PostgreSQL (`AdminBooking` confirmed & requested multi-day spans, `Event` confirmed & pending, and non-ocular active `Inquiry` rows including `booking_downpayment` / `zeni_direct_booking` pending holds) with zero PII exposed.
- `components/client/useLiveZionCalendar.ts`: created a shared client live-sync hook subscribing all client calendar UIs to `/api/client/calendar` (`cache: 'no-store'`) with silent tab-return (`visibilitychange`) and cross-widget booking/inquiry update (`notifyLiveZionCalendarUpdated`) synchronization.
- `components/client/HomeCalendarSection.tsx`, `components/client/HomeCalendarSection.module.css`: removed the entire top `.statusBar` strip (`Live Zion Schedule`, timestamp, `open`/`ideal`/`booked` pill counters, and top-bar refresh button plus unused CSS/keyframes), preserved the uncluttered two-column calendar + Selected Date Status + `Perfect Dates to Book` helper layout, and aligned holiday tiles, badges, and legend (`Ideal Pick`, `Available`, `Inquired`, `Booked`, `Holiday`) identically with Zeni and Book Now.
- `lib/chatbot/concierge-enhancements.ts`, `services/chatbot/receptionist.ts`, `services/orchestration/receptionist-turn.adapter.ts`, `components/chatbot/ChatCalendarWidget.tsx`, `components/chatbot/ChatFormPrimitives.tsx`, `components/chatbot/ChatBookingJourneyWidget.tsx`, `components/chatbot/ChatInquiryWidgets.tsx`, `components/chatbot/ChatBookingAndVisitWidgets.tsx`: removed all legacy synthetic hash bookings/inquiries and Monday-mod-3 blocks from `evaluateConciergeDate`, switched Zeni's server queries and n8n turn adapter to `loadLiveZionCalendarSetsSafe`, standardized Manila timezone dates, synced Zeni's calendar & inline date pickers live to `/api/client/calendar`, and simplified legends to truthful states (`Open`, `Inquired`, `Booked`, `Holiday`, plus `Closed Mon` in ocular visit mode).
- `lib/booking/booking-helpers.ts`, `components/client/ZionDatePicker.tsx`, `app/booking/_components/BookingJourneyClient.tsx`, `app/booking/_components/BookingAlternateFlows.tsx`: removed all synthetic hash scheduling from `resolveScheduleStatus` / `resolveOcularVisitDateStatus`, added `holiday` status support and tooltips to `ZionDatePicker`, wired Book Now's Event Booking, Event Inquiry, and Ocular Visit flows to live `useLiveZionCalendar()` data, and broadcast `notifyLiveZionCalendarUpdated()` upon submission.

Verification actually executed:

- `node --import tsx --test lib/public-calendar.test.ts` (6/6 passed, including full-month 3-way Homepage/Chatbot/Book Now parity & zero synthetic bookings), `node --import tsx --test app/booking/_components/booking-alternate-flows.test.ts` (5/5 passed), `npm run test:chatbot` (83/83 passed across 10 test files), `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks), `npm run check:client-boundary` (943 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), and `npm run lint` (`eslint . --max-warnings=0`, 0 errors/warnings).

Review limits:

- `npm run build` skipped due to transient Windows sandbox `.next/` `EPERM`; pre-existing unrelated `.codex-spreadsheet-work*` files (`check:hygiene`) and `public/images/payment` (`check-removed-features`) remain untouched; live browser visual QA across Homepage, Zeni Chatbot, and `/booking` (desktop, `320px` mobile, `200%` text scaling / `400%` zoom, keyboard operation, reduced motion, and live DB booking updates) plus cross-chat design handoffs to Client (`01a1e86c-a06e-7563-ba02-c4eef00d1662`), Receptionist (`01a1e870-2dee-7d41-a2bf-e588153feaff`), Admin (`01a1b015-4221-74e3-9436-578e8066c855`), and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 3 December 2026 — Live Zion Calendar & "Perfect Dates to Book" Helper on Client Homepage

User task: Add a Zion Calendar section on the public client homepage that accurately displays the live, updated status of Zion's venue calendar along with helper indicators so visitors can clearly see which dates remain open and which dates are ideal to book for their event.

Affected files:

- `lib/public-calendar.ts`, `lib/public-calendar.test.ts`: created a pure Manila-time calendar evaluation and recommendation engine (`evaluatePublicCalendarDay`, `buildPublicCalendarMonth`, `pickRecommendedDates`, `findNearestOpenDates`) with exact live status precedence (`booked > pending/inquired > available`, zero synthetic hash bookings), Philippine public holiday & Monday ocular-maintenance planning notes, 4 client preference filters (`Best Overall`, `Weekends`, `Weekdays`, `Soonest Open`), and unit tests.
- `services/public-calendar.ts`, `app/api/client/calendar/route.ts`: built a `server-only` live PostgreSQL availability reader and public `GET /api/client/calendar?year=YYYY&month=MM` (`force-dynamic`, `cache-control: no-store`) endpoint aggregating real confirmed bookings (`AdminBooking.CONFIRMED`, `Event.CONFIRMED`, including multi-day spans in `Asia/Manila`), pending requests (`AdminBooking.REQUESTED`, `Event.PENDING`), and active event inquiries (excluding ocular visit rows) with zero private client PII exposed.
- `components/client/HomeCalendarSection.tsx`, `components/client/HomeCalendarSection.module.css`, `app/page.tsx`: added the `ZION CALENDAR` section to the client homepage between `FeaturesSection` and `TestimonialSection`, pairing a live-synced interactive monthly calendar (`Ideal Pick` gold sparkle indicator, `Available` green dot, `Pending / Inquired` amber dot, `Booked` strikethrough + red dot, holiday cue, accessible legend, live sync timestamp + refresh control, and tab-return auto-refresh) with a Selected Date guidance inspector (`Book This Date` → `/booking?eventDate=...`, `Inquire First` → `/booking?mode=inquiry&eventDate=...`, and 3 closest open alternatives when a booked/pending date is inspected) and a filterable `Perfect Dates to Book` quick-pick helper—built strictly with `styles/tokens.css` tokens, calibrated typography weights (`400`/`500`/`600`), `44px` touch targets, visible focus rings, `320px` mobile reflow, and `prefers-reduced-motion` support.

Verification actually executed:

- `node --import tsx --test lib/public-calendar.test.ts` (4/4 passed), `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks), `npm run check:client-boundary` (942 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), and `npm run lint` (`eslint . --max-warnings=0`, 0 errors/warnings).

Review limits:

- `npm run build` skipped due to transient Windows sandbox `.next/` `EPERM`; pre-existing unrelated `.codex-spreadsheet-work*` files (`check:hygiene`) and `public/images/payment` (`check-removed-features`) remain untouched; live browser visual QA of the homepage Zion Calendar section across desktop, `320px` mobile, `200%` text scaling / `400%` zoom, keyboard operation, reduced motion, and live DB booking updates plus cross-chat design handoffs to Client panel developer (`01a1e86c-a06e-7563-ba02-c4eef00d1662`), Admin panel developer (`01a1b015-4221-74e3-9436-578e8066c855`), and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 3 December 2026 — Role-Based, Restrained Typography Calibration Across All Surfaces

User task: Ensure font families, text formatting, and weights across the entire system match each element's scenario, functionality, role, and hospitality vibe without looking heavy, loud, or exaggerated.

Affected files:

- `styles/tokens.css`, `styles/primitives.css`: added semantic role tokens (`--weight-display: 400`, `--weight-heading: 500`, `--weight-label: 500`, `--weight-emphasis: 600`, `--tracking-eyebrow: 0.1em`, `--tracking-button: 0.08em`); calibrated `.page-title`, `.section-title`, `.public-page :where(h1, h2, h3, h4)`, and `.info-heading` down from heavy `600` to refined `--weight-heading` (`500`) and `.eyebrow` to `--weight-label` (`500`) with `0.1em` tracking so Playfair Display stays airy and editorial.
- `app/contact/page.tsx`, `app/contact/_components/InquiryForm.tsx`, `components/client/HomeContactSection.tsx`, `components/client/HomeContactSection.module.css`, `components/client/HomeFaqSection.tsx`, `components/client/HomeFaqSection.module.css`: removed stacked `600`/`700` bolding across Contact Us cards and Inquiry Form — setting card titles to `Playfair Display 500`, display `How can we help?` to `400`, addresses/directions/times to `Inter 400` (`tabular-nums`), day labels and phone/email links to calm `Inter 500`, form labels to friendly sentence-case `Inter 500`, form inputs to `1rem` (`text-base`), and `Send Message` to calm `Inter 500` (while preserving non-bold `400` CTAs on the homepage Contact band).
- `components/layout/Navbar.tsx`, `components/layout/Footer.tsx`, `components/client/HeroSection.tsx`, `components/client/CinematicPageHero.tsx`, `components/events/PackageHeroSection.tsx`, `components/client/SpacesSection.tsx`, `components/client/FeaturesSection.tsx`, `components/client/PartnersSection.tsx`, `components/client/TestimonialSection.module.css`, `app/about/page.tsx`, `app/faq/_components/FAQClient.tsx`, `components/client/PolicyDocumentView.tsx`, `components/client/FacilitiesShowcase.tsx`, `app/gallery/page.tsx`, `components/client/CategorizedGallery.tsx`, `app/testimonies/_components/TestimoniesClient.tsx`, `components/client/ClientFeatureUnavailable.tsx`, `components/public-content/StructuredContentRenderer.tsx`, `components/client/ZionDatePicker.tsx`, `app/error.tsx`, `app/not-found.tsx`: aligned display headings to `Playfair Display 400`, card/section headings to `500`, FAQ/policy questions and filters to `Inter 500`, functional consent copy from serif to `Inter`, primary CTAs and badges from loud `font-bold tracking-[0.18em–0.28em]` to restrained `font-medium`/`font-semibold` with `0.08em–0.14em` tracking, and numeric rates to `Inter 600 tabular-nums`.
- `components/events/PackageLayout.tsx`, `components/events/PackageFlipbook.tsx`, `components/events/PackageFlipbook.module.css`, `app/booking/_components/JourneyMountainMap.tsx`, `app/booking/_components/BookingZionMapAndRecap.tsx`, `app/booking/_components/BookingJourneyClient.tsx`, `app/booking/_components/BookingAlternateFlows.tsx`, `app/booking/_components/BookingPostReviewFlow.tsx`: converted all 12 `font-serif font-bold` pricing/downpayment/guest-count displays to crisp `Inter 600 tabular-nums`, replaced 159 `font-bold` instances across booking flows with restrained `font-semibold`, and calmed wide `0.16em–0.22em` uppercase tracking.
- `components/chatbot/Chatbot.module.css`, `components/admin/AdminZenaAssistant.module.css`, `components/admin/admin.module.css`: calibrated 59 Zeni and 6 Zenti `700`-weight rules plus admin sidebar brand typography to role tokens (`--weight-heading` `500` on serif titles, `Inter --weight-emphasis` `600` + `tabular-nums` on numeric counters/prices, `--weight-label` `500` on form/calendar labels, and `--weight-emphasis` `600` on primary actions and status badges).

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks), `npm run check:client-boundary` (936 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), and `npm run lint` (`eslint . --max-warnings=0`, 0 errors/warnings).

Review limits:

- `npm run build` skipped due to transient Windows sandbox `.next/` `EPERM`; pre-existing unrelated `.codex-spreadsheet-work*` files (`check:hygiene`) and `public/images/payment` (`check-removed-features`) remain untouched; live browser visual QA across desktop, `320px` mobile, `200%` text scaling / `400%` zoom, light/dark themes, and reduced motion plus cross-chat design handoffs to Admin (`01a1b015-4221-74e3-9436-578e8066c855`), Client (`01a1e86c-a06e-7563-ba02-c4eef00d1662`), Receptionist (`01a1e870-2dee-7d41-a2bf-e588153feaff`), Developer (`01a1e074-3bc3-7ef1-95ac-ab12e3201b27`), and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 3 December 2026 — System-Wide Typography, Weight & Readability Rebuild (Contact Us & Client Surfaces)

User task: Rebuild font styles, thickness, and legibility across the system—especially fixing hard-to-read Contact Information and Business Hours text on `/contact`—so text across all surfaces is visible, clean, clear, neat, and user-friendly.

Affected files:

- `styles/tokens.css`, `app/globals.css`, `styles/primitives.css`: added `--weight-bold: 700` and refined `--line-body: 1.65` / `--line-heading: 1.22`; enabled `Inter` high-legibility OpenType glyph features (`'cv02', 'cv03', 'cv04', 'cv11'`, `font-optical-sizing: auto`, `text-rendering: optimizeLegibility`) globally on `body`; added `font-variant-numeric: lining-nums` on `.font-serif` / `.font-sahitya` so Playfair Display headings and numbers never render bobbing oldstyle figures; elevated public `h1`–`h4` and `.info-heading` weights to balanced `--weight-semibold` (`600`) while keeping readable body/form content in `Inter` (`400`–`600`).
- `app/contact/page.tsx`, `app/contact/_components/InquiryForm.tsx`: rebuilt all Contact Us cards (**Our Location**, **Business Hours**, **Contact Information**, **Social Media**, **How can we help?**, and **Direction**) to keep crisp semibold Playfair Display strictly for headings while switching addresses, visiting hours, phone numbers, email addresses, descriptions, directions, and form toast/helper notes to clean `Inter` (`font-sans`) with `tabular-nums`, balanced `font-medium`/`font-semibold` weights, clear `Email Address` / `Phone Number` micro-labels, full-contrast text tokens (eliminating faded `text-ink/65`), and responsive `pl-0 sm:pl-16` reflow for `320px` mobile.
- `app/about/page.tsx`, `app/faq/_components/FAQClient.tsx`, `components/client/PolicyDocumentView.tsx`, `components/client/FacilitiesShowcase.tsx`, `app/gallery/page.tsx`, `components/client/CategorizedGallery.tsx`, `app/testimonies/_components/TestimoniesClient.tsx`, `components/client/FeaturesSection.tsx`, `components/client/HomeFaqSection.tsx`, `components/client/HomeContactSection.tsx`, `components/client/HomeContactSection.module.css`, `components/client/ClientFeatureUnavailable.tsx`, `components/events/PackageLayout.tsx`, `components/events/PackageFlipbook.tsx`, `components/events/PackageFlipbook.module.css`, `components/layout/Footer.tsx`, `app/booking/_components/JourneyMountainMap.tsx`, `app/booking/_components/BookingJourneyClient.tsx`, `app/booking/_components/BookingAlternateFlows.tsx`: aligned all body paragraphs, FAQ/policy answers, search inputs, review textareas, filter controls, section subtitles, phone/hours links, package prices, and guest-count numeric inputs to crisp `Inter` (`font-sans`, `tabular-nums` for numbers) while reserving Playfair Display for editorial headings.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks), `npm run check:client-boundary`, `npm run typecheck` (`tsc --noEmit`, 0 errors), and `npm run lint` (`eslint . --max-warnings=0`, 0 errors/warnings).

Review limits:

- `npm run build` skipped due to transient Windows sandbox `.next/` `EPERM`; because shared typography rules in `styles/tokens.css`, `app/globals.css`, and `styles/primitives.css` were updated, cross-panel visual QA across desktop, `320px` mobile, `200%` text scaling / `400%` zoom, light/dark themes, and reduced motion plus design handoffs to all four panel chats (Admin `01a1b015-4221-74e3-9436-578e8066c855`, Client `01a1e86c-a06e-7563-ba02-c4eef00d1662`, Receptionist `01a1e870-2dee-7d41-a2bf-e588153feaff`, Developer `01a1e074-3bc3-7ef1-95ac-ab12e3201b27`) and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 3 December 2026 — Updated Client Panel Location to Verified Zion Google Maps Pin

User task: Update the venue address and location displayed across the public client panel to match the exact address and location pinned on Zion Events Place's Google Maps listing.

Affected files:

- `config/brand.ts`: replaced the outdated `82MH+QPG, United Bayanihan Proper Rd` address and landmarks with the exact Google Maps pinned address (`Father Masi St, San Antonio, San Pedro, 4023 Laguna`), structured lines (`Father Masi St`, `San Antonio, San Pedro`, `4023 Laguna`), Plus Code (`923P+6P San Pedro, Laguna`), Place ID (`ChIJb0cLGSvXlzMRt6zfpOqEr3M`), coordinates (`14.3530466, 121.0367932`), pinned `embedUrl`/`directionsUrl`, and updated directions from SLEX San Pedro Exit via Barangay San Antonio / Holiday Hills and Father Masi Street.
- `components/client/HomeContactSection.tsx`: replaced the hardcoded homepage address string with `{BRAND.address.full}` so the homepage Contact Us Location column stays synced with `Footer`, `/contact`, `/booking` map recap, printable receipts, `/privacy`, and Zeni.
- `config/chatbot.ts`, `lib/chatbot/visual-cards.ts`, `lib/chatbot/conversation.test.ts`: updated Zeni location/map trigger keywords (`father masi`, `san antonio`, `holiday hills`, `923p+6p`, `slex san pedro`) and test fixture to match the pinned address.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks), `npm run check:client-boundary`, `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 errors/warnings), and `npm run test:chatbot`.

Review limits:

- `npm run build` skipped due to transient Windows sandbox `.next/` `EPERM`; local n8n workflow JSON templates (`services/orchestration/workflows/*.json`) were left outside client-panel scope unless synced separately; live browser QA across `/` (Contact Us), Footer, `/contact`, `/booking` map recap, and Zeni plus cross-chat design handoffs to Client panel developer (`01a1e86c-a06e-7563-ba02-c4eef00d1662`), receptionist chatbot (`01a1e870-2dee-7d41-a2bf-e588153feaff`), and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 3 December 2026 — Dedicated Package-Specific Progress Animations on Book Now Page

User task: Rebuild the Book Now progress indicator so every selected celebration package displays its own unique, dedicated illustrated progress animation instead of the wavy water animation (e.g., Wedding shows a bride walking down a floral petal-lined aisle toward a draped ceremony arch, church chapel, and waiting groom), applying across all celebration packages while preserving the wavy water animation for `Venue Only` (and initial unselected / Ocular Visit modes).

Affected files:

- `app/booking/_components/journeySceneConfig.ts`, `app/booking/_components/journeySceneConfig.test.ts`: added pure package-scene resolution (`resolveJourneySceneKey`, returning `null` for `Venue Only` and empty/Ocular states), traveler progression math across 5-step and 3-step flows (`computeSceneTravelPosition`), and poetic milestone captions (`getJourneySceneCaption`) with unit tests.
- `app/booking/_components/PackageJourneyScene.tsx`, `app/booking/_components/PackageJourneyScene.module.css`: built six bespoke `800×128` illustrated SVG progress scenes using strictly `styles/tokens.css` variables and `prefers-reduced-motion: reduce` support:
  - **Wedding**: golden-hour sunset sky, floral-and-petal bridal aisle runner, walking bride with billowing sheer veil & bouquet advancing toward a church steeple, white draped floral ceremony arch with chandelier, and waiting groom (uniting beneath the arch with rising hearts upon completion).
  - **Debut**: champagne ballroom chandeliers, rose-gold grand carpet lined with blooming 18 Roses pedestals, waltzing debutante in a tiered gown & golden tiara approaching an illuminated `"18"` stage arch.
  - **Birthday**: swaying bunting pennants, confetti lane, party-hat celebrant carrying bobbing helium balloons approaching a three-tier frosted birthday cake with flickering candles & wrapped gifts.
  - **Christening**: serene morning sunbeams, olive-branch & taper-candle sanctuary path lighting up behind a gliding white peace dove carrying an olive sprig toward a sunlit chapel & baptismal font.
  - **Christmas Party**: gently falling snow, snow-dusted pines, crimson-and-gold gift sleigh gliding along a glowing trail toward a decorated evergreen Christmas tree crowned with a twinkling golden star.
  - **Gender Reveal**: pastel pink-to-blue sky & clouds, intertwining celebration ribbons, floating golden `"?"` mystery balloon with pink & blue ribbons gliding toward a pink-and-blue balloon reveal arch.
- `app/booking/_components/JourneyMountainMap.tsx`: swaps the wavy water glass tube cleanly for `<PackageJourneyScene>` plus a refined champagne milestone rail whenever one of the six celebration packages is selected, skips the wave `requestAnimationFrame` loop while a themed scene is active, displays the live scene milestone caption, and preserves the connected golden ocean wave for `Venue Only`, initial unselected state, and Ocular Visit.

Verification actually executed:

- `node --import tsx --test app/booking/_components/journeySceneConfig.test.ts app/booking/_components/journeyWaveGeometry.test.ts`, `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks), `npm run check:client-boundary`, `npm run typecheck` (`tsc --noEmit`, 0 errors), and `npm run lint` (`eslint . --max-warnings=0`, 0 errors/warnings).

Review limits:

- `npm run build` skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA of all six package progress scenes + `Venue Only` wave across desktop, `320px` mobile, `200%` text scaling / `400%` zoom, keyboard step navigation, and `prefers-reduced-motion: reduce`, plus cross-chat design handoffs to Client panel developer (`01a1e86c-a06e-7563-ba02-c4eef00d1662`) and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`), remain pending.

## 2 December 2026 — Seamless Connected Ground-Touching Smooth Ocean Wave on Book Now Progress Map

User task: Rebuild the surging progress wave on the Book Now page so the rolling ocean waves are directly connected to the sharp, ground-touching pointed shoreline tip with perfectly smooth curves and zero seam.

Affected files:

- `app/booking/_components/journeyWaveGeometry.ts`, `app/booking/_components/journeyWaveGeometry.test.ts`: added a pure SVG geometry engine (`shorelineEnvelope`, `evaluateSurgeProgress`, `buildSmoothSplineThroughPoints`, `buildConnectedWaveFrame`) that modulates three parallax ocean-swell layers and one unbroken white sea-foam crest line through a $C^1$-smooth zero-slope-join shoreline envelope down to `y = 24` on the ground, rendered as continuous quadratic Bézier midpoint splines (`Q`) with zero polygonal facets and zero separate tip seam.
- `app/booking/_components/JourneyMountainMap.tsx`, `app/booking/_components/BookingJourney.module.css`: replaced the multi-SVG clipped track and separate static wave nose with one unified `800×24` SVG driven smoothly via `requestAnimationFrame` DOM path updates (zero per-frame React re-renders; pauses cleanly under `prefers-reduced-motion: reduce`, narrow mobile viewports, and hidden tabs), clipping moving sunlit shimmer and underwater micro-bubbles directly inside the exact smooth live water silhouette using approved `styles/tokens.css` variables.

Verification actually executed:

- `node --import tsx --test app/booking/_components/journeyWaveGeometry.test.ts` (4/4 passed), `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks), `npm run check:client-boundary`, `npm run typecheck` (`tsc --noEmit`, 0 errors), and `npm run lint` (`eslint . --max-warnings=0`, 0 errors/warnings).

Review limits:

- `npm run build` skipped due to transient Windows sandbox `.next/` `EPERM`; live visual QA of the surging wave tip across Steps 1–5 (and 3-step ocular/inquiry tracks) on desktop (`md+`), `320px` mobile, `200%` text scaling / `400%` zoom, and `prefers-reduced-motion: reduce`, plus cross-chat design handoffs to Client panel developer (`01a1e86c-a06e-7563-ba02-c4eef00d1662`) and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 2 December 2026 — Realistic Book-Flipping Sound Engine & Sound Toggle in Package Flipbooks

User task: Rebuild the event package flipbook across all package pages to add an accurate, realistic physical book/page-flipping sound feature.

Affected files:

- `lib/events/flipbook-sound.ts`, `lib/events/flipbook-sound.test.ts`: created a browser-safe, zero-latency physically modeled Web Audio foley engine generating textured pink-paper, cellulose paper-grain friction, and warm hardcover board buffers with room-mic EQ and tabletop early reflections; models distinct acoustic profiles for hardcover opening (`cover-open`), hardcover closing (`cover-close`), forward/backward single-page turns (`page-next` / `page-prev` with directional stereo panning, thumb corner lift, micro-fluttered sheet arc, stiff brochure-stock bow resonance, and soft air-cushion settle), rapid multi-page thumb riffles (2–4 staggered leaves when jumping across multiple pages from Contents or chapter tabs), organic per-flip micro-variation, rapid-input debounce, click-free zero-initialized envelopes, suspended `AudioContext` recovery, and session-persisted mute preference helpers.
- `components/events/PackageFlipbook.tsx`, `components/events/PackageFlipbook.module.css`: wired realistic flip audio into cover open, cover close, Prev/Next, Contents/TOC jumps, fullscreen chapter tabs, and fullscreen `ArrowLeft`/`ArrowRight` navigation across all six event package pages (`weddings`, `birthdays`, `debuts`, `christmas-party`, `christening`, `gender-reveal`); added an accessible `44px × 44px` `Page flip sound` toggle button (`Volume2` / `VolumeX`, stable `aria-label`, `aria-pressed`, visible `:focus-visible`, approved `styles/tokens.css` variables, `320px` truncation safety, and `prefers-reduced-motion` transition disable) in both the inline `.pageTopBar` and fullscreen `.spreadTopRibbon`.

Verification actually executed:

- `node --import tsx --test lib/events/flipbook-sound.test.ts` (7/7 passed), `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks), `npm run check:client-boundary`, `npm run typecheck` (`tsc --noEmit`, 0 errors), and `npm run lint` (`eslint . --max-warnings=0`, 0 errors/warnings).

Review limits:

- `npm run build` skipped due to transient Windows sandbox `.next/` `EPERM`; live human browser audio listening QA (auditioning loudness, paper crispness, stereo pan, hardcover open/close, and multi-page riffles across desktop/mobile browsers) plus visual/keyboard/320px/zoom QA and cross-chat design handoffs to Client panel developer (`01a1e86c-a06e-7563-ba02-c4eef00d1662`) and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 2 December 2026 — Emphasized Book an Ocular Visit CTA on Homepage Contact Us

User task: Change the button colors and visual emphasis of "Send a Message" and "Book an Ocular Visit" on the client homepage Contact Us section so "Book an Ocular Visit" stands out as the main attraction.

Affected files:

- `components/client/HomeContactSection.tsx`, `components/client/HomeContactSection.module.css`: placed `Book an Ocular Visit` (`/booking?mode=ocular`) first with `CalendarCheck` + `ArrowRight` icons and an eye-catching `.primaryCta` background (`--palette-booklet-cover` / `--palette-client-button-hover` hover) and `Send a Message` (`/contact#message-us`) second with a calm `.secondaryCta` white background (`--palette-white` / soft cream hover), keeping both buttons in matching non-bold regular text (`font-weight: 400`, `--palette-ink`); increased internal padding, vertical cell gaps (`0.85rem`), channel spacing (`0.8rem` between phone and email), and structured Visiting Hours rows (`0.75rem` gap between Tue–Sat and Sunday) so every column is airy and easy to read.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks), `npm run check:client-boundary` (956 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), and `npm run lint` (`eslint . --max-warnings=0`, 0 errors/warnings).

Review limits:

- `npm run build` skipped due to transient Windows sandbox `.next/` `EPERM`; live visual QA across desktop, `320px` mobile, `200%` text scaling / `400%` zoom, keyboard navigation, and reduced motion plus cross-chat design handoffs to Client panel developer (`01a1e86c-a06e-7563-ba02-c4eef00d1662`) and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 1 December 2026 — Continuous Zeni Launcher Gestures & Motion After Closing Greeting Bubble or Chat

User task: Keep Zeni's mascot greeting gestures, waving animation, and motion active even after the client dismisses/collapses the greeting speech bubble or closes the chat dialog.

Affected files:

- `components/chatbot/ChatLauncher.tsx`, `components/chatbot/ChatLauncher.module.css`: decoupled `greetingsEnabled` from `allowMotion` so dismissing the speech bubble (`Dismiss greeting`) hides only the bubble while keeping Zeni's animated gestures and breathing motion running (still honoring OS `prefers-reduced-motion: reduce`); reset hover/focus state cleanly on chat open so stale hover/focus cannot freeze the launcher after closing the dialog; keyed `<Image>` by `avatar.src` so animated WebP playback restarts cleanly when re-shown; chained `mascot-greet` smoothly into infinite `mascot-breathe` on `.mascotWave` so focused/hovered states remain lively without stopping after 0.55s.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks), `npm run check:client-boundary` (956 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), and `npm run lint` (`eslint . --max-warnings=0`, 0 errors/warnings).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files (`check:hygiene`) and `public/images/payment` (`check-removed-features`) remain untouched; `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser QA of Zeni's mascot animation after dismissing the speech bubble and after opening/closing the chat dialog (plus `prefers-reduced-motion: reduce`) and cross-chat design handoffs to receptionist chatbot (`01a1e870-2dee-7d41-a2bf-e588153feaff`) and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 1 December 2026 — Unified Single-Container Layout for Homepage FAQ & Contact Us Sections

User task: Consolidate the items inside the homepage Frequently Asked Questions section and inside the Contact Us section so each section renders inside one cohesive container instead of separate floating cards.

Affected files:

- `components/client/HomeFaqSection.tsx`, `components/client/HomeFaqSection.module.css`: grouped all four single-open FAQ accordion rows and the integrated `View All FAQs` footer bar inside one unified rounded container separated by subtle hairline dividers (`--palette-gold` / `--palette-paper` / `--palette-cream`).
- `components/client/HomeContactSection.tsx`, `components/client/HomeContactSection.module.css`: grouped all contact details into three balanced columns (`Location`, combined `Phone & Email`, and `Visiting Hours`) plus the integrated `Send a Message` / `Book an Ocular Visit` footer bar inside one unified rounded container with responsive hairline dividers (3 columns with vertical dividers on `md+`, stacked horizontal dividers on mobile).

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero new literal colors or undersized text), `npm run check:client-boundary` (956 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), and `npm run lint` (`eslint . --max-warnings=0`, 0 errors/warnings).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files (`check:hygiene`) and `public/images/payment` (`check-removed-features`) remain untouched; `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA of both unified containers across desktop, tablet, `320px` mobile, `200%` text scaling / `400%` zoom, keyboard operation, and reduced motion plus cross-chat design handoffs to Client panel developer (`01a1e86c-a06e-7563-ba02-c4eef00d1662`) and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 1 December 2026 — Dedicated Standalone Homepage FAQ & Contact Us Sections

User task: Separate the homepage FAQ and Contact Details into two dedicated standalone sections positioned between Testimonies and Our Trusted Partners, styled identically to Our Spaces, Our Event Featured, Gallery, and Our Trusted Partners while remaining compact.

Affected files:

- `components/client/HomeFaqSection.tsx`, `components/client/HomeFaqSection.module.css`, `components/client/HomeContactSection.tsx`, `components/client/HomeContactSection.module.css`, `app/page.tsx`: replaced the combined `HomeFaqAndContactSection` with two standalone full-width sections (`FREQUENTLY ASKED QUESTIONS` and `CONTACT US`) using the exact homepage editorial fading-line serif heading pattern and `max-w-6xl` layout (`HomeFaqSection` renders a compact 2×2 single-open accordion grid + `View All FAQs` button; `HomeContactSection` renders a single horizontal 4-column contact card strip for Location, Phone, Email, and Visiting Hours + `Send a Message` / `Book an Ocular Visit` CTAs), styled strictly with `styles/tokens.css` tokens, `44px` touch targets, visible focus rings, `320px` wrapping, and reduced-motion support.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero new literal colors or undersized text), `npm run check:client-boundary` (956 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), and `npm run lint` (`eslint . --max-warnings=0`, 0 errors/warnings).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files (`check:hygiene`) and `public/images/payment` (`check-removed-features`) remain untouched; `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA of both standalone sections on desktop, `320px` mobile, `200%` text scaling / `400%` zoom, keyboard operation, and reduced motion plus cross-chat design handoffs to Client panel developer (`01a1e86c-a06e-7563-ba02-c4eef00d1662`) and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 1 December 2026 — Homepage Compact FAQ & Contact Band, House Rules & Privacy Pages, and Uncluttered Footer Legal Bar

User task: Add a space-efficient FAQ and Contact Details section on the public client homepage between Testimonies and Our Trusted Partners; add Privacy Policy and House Rules links alongside Terms & Conditions and Event Policies in the footer without crowding or bloating footer height; populate House Rules and Privacy Policy using the relevant clauses extracted from Terms & Conditions and Event Policies and remove those extracted clauses cleanly from Terms & Conditions and Event Policies.

Affected files:

- `components/client/HomeFaqAndContactSection.tsx`, `components/client/HomeFaqAndContactSection.module.css`, `app/page.tsx`: added a compact two-column split band right after `TestimonialSection` and before `PartnersSection` pairing four collapsed-by-default single-open client FAQs (from `publicFaqs` with a `View all FAQs` link to `/faq`) beside an inset Contact Details card (location + directions link, clickable phone & email, visiting hours, and compact `Contact Us` / `Book a Visit` links) styled exclusively with `styles/tokens.css` variables, `44px` touch targets, visible focus outlines, `320px` wrapping, and reduced-motion support.
- `config/policy-types.ts`, `config/house-rules.ts`, `config/privacy.ts`, `config/terms.ts`, `config/policies.ts`, `config/chatbot.ts`: extracted on-site venue clauses (`Decoration Restrictions`, `Cleanliness & Trash Management`, `Pre-Event Access Limitation`, `Room Use & Non-Smoking Rules`, `Swimming Pool Use`, `Client & Guest Conduct`, `Lost and Found`) into `houseRulesData` and privacy/media release clauses (`Marketing & Social Media Release` plus venue inspection documentation, booking/inquiry data handling, and privacy contact instructions) into `privacyData`, removed all extracted sections cleanly from `termsData` (renumbered 1–9) and `policiesData` (renumbered 1–8), and indexed `/rules` and `/privacy` in `websiteChatSources`.
- `components/client/PolicyDocumentView.tsx`, `config/public-page-heroes.ts`, `app/terms/_components/TermsClient.tsx`, `app/policies/_components/PoliciesClient.tsx`, `app/policies/page.tsx`, `app/rules/_components/RulesFallback.tsx`, `app/privacy/_components/PrivacyFallback.tsx`, `app/privacy/page.tsx`: created a shared searchable accessible accordion view used consistently across `/terms`, `/policies`, `/rules`, and `/privacy` (preserving CMS overrides in `/rules` and `/privacy` when published), with dedicated hero slide groups (`policies`, `privacy`, `rules`, `terms`).
- `components/layout/Footer.tsx`: updated the bottom legal bar into a clean `<nav aria-label="Legal and venue policies">` displaying `Terms & Conditions`, `Event Policies`, `House Rules`, and `Privacy Policy` with generous breathing room (`gap-x-5 gap-y-1.5`) and `lg:flex-row` alignment so the footer stays compact and uncluttered across mobile, tablet, and desktop.
- `lib/chatbot/conversation.test.ts`: added a regression test confirming all moved clauses exist only in `houseRulesData` / `privacyData`, are absent from `termsData` / `policiesData`, and are indexed in `websiteChatSources`.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero new literal colors or undersized text), `npm run check:client-boundary` (954 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 errors/warnings), `npm run test:chatbot` (74/74 passed), and `npm run test:admin` (18/18 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files (`check:hygiene`) and `public/images/payment` (`check-removed-features`) remain untouched; `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA of the homepage FAQ/Contact footprint, all four policy/legal routes (`/terms`, `/policies`, `/rules`, `/privacy`), and the footer legal bar across desktop, `320px` mobile, `200%` text scaling / `400%` zoom, keyboard navigation, and reduced motion plus cross-chat design handoffs to Client panel developer (`01a1e86c-a06e-7563-ba02-c4eef00d1662`), receptionist chatbot (`01a1e870-2dee-7d41-a2bf-e588153feaff`), Admin panel developer (`01a1b015-4221-74e3-9436-578e8066c855`), and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 1 December 2026 — Dedicated "Start a New Entry" Launcher After Completed Zeni Flows

User task: Show a dedicated button in Zeni once an event booking, inquiry, or ocular visit flow is completed so visitors can cleanly start a fresh entry to book an event, arrange an ocular visit, or submit an inquiry.

Affected files:

- `components/chatbot/ChatNewEntryLauncher.tsx`, `components/chatbot/Chatbot.tsx`, `components/chatbot/Chatbot.module.css`: added a dedicated, single-button `Start a New Entry` toggle (`aria-expanded`, `aria-controls`, `Escape`-to-collapse with focus return, `44px` touch target, approved `styles/tokens.css` variables, and reduced-motion rules) beneath the latest completed flow summary; expanding reveals three clean, breathable entry choices (**Book an Event**, **Arrange Ocular Visit**, **Start Inquiry**) without crowding the confirmation card or stacking bottom suggestion pills.
- `lib/chatbot/types.ts`, `lib/chatbot/conversation.ts`, `lib/chatbot/inquiry-flow.ts`, `lib/chatbot/direct-booking-flow.ts`, `lib/chatbot/concierge-enhancements.ts`, `lib/chatbot/flow-history.ts`, `services/chatbot/receptionist.ts`: tagged completed booking/inquiry/ocular replies (`flowCompleted`, `isCompletedFlowReply`, `shouldShowNewEntryLauncher`), added `resetEntryFieldsForNewFlow` and per-entry `inquiryTicketReference` so `{ newEntry: true }` starts a blank form with a distinct ticket/reference without overwriting prior records, and refined `mergeExchangeIntoHistory` so subsequent completed ocular visits or inquiries preserve earlier completed summary passes in the chat thread while keeping in-place inline edits intact.
- `lib/chatbot/conversation.test.ts`, `lib/chatbot/integration.test.ts`: added unit and end-to-end HTTP integration tests covering completion detection across all three flows, clean fresh-entry state reset, distinct inquiry ticket generation, and multi-entry history preservation.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero new literal colors or undersized text), `npm run check:client-boundary` (946 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 errors/warnings), and `npm run test:chatbot` (73/73 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA of the `Start a New Entry` button and expanded 3-choice panel after Booking, Inquiry, and Ocular Visit completion (desktop & `320px` mobile, `200%` text scaling / `400%` zoom, keyboard navigation & `Escape` collapse, reduced motion) plus cross-chat design handoffs to receptionist chatbot (`01a1e870-2dee-7d41-a2bf-e588153feaff`), Client panel developer (`01a1e86c-a06e-7563-ba02-c4eef00d1662`), and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 1 December 2026 — Uniform Ocular Viewing Time Slots & On-Select Shared-Slot Client Reminder

User task: Remove the `Shared · 30 min` label and pre-highlighted container styling from viewing time slots already booked by another client, and instead display a dedicated small client notification only once the client selects that shared time slot.

Affected files:

- `components/chatbot/ChatBookingAndVisitWidgets.tsx`, `components/chatbot/Chatbot.module.css`, `app/booking/_components/BookingAlternateFlows.tsx`: removed the `Shared · 30 min` pill/text and pre-highlighted styling across all three viewing time grids (`ChatSiteVisitFormWidget`, `ChatSiteVisitSummaryWidget` inline editor, and `/booking?mode=ocular` `OcularVisitStepPanel`) so every unselected slot renders uniformly (`Available`) and every selected slot shows a clean `Selected` indicator; added a dedicated compact client reminder (`role="status" aria-live="polite"`, `.ocularSharedNotice`) beneath the viewing time grid that appears only when the selected slot has another client booked for the same hour (`isShared === true`), reminding the visitor that another client has also booked that time and the visit will run as a shared 30-minute tour.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero new literal colors or undersized text), `npm run check:client-boundary` (937 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), and `npm run test:chatbot` (71/71 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA of uniform unselected slots and the on-select shared-slot reminder banner (in-chat & `/booking?mode=ocular`, desktop & `320px` mobile, `200%` text scaling / `400%` zoom, keyboard radio selection, reduced motion) plus cross-chat design handoffs to Client panel developer (`01a1e86c-a06e-7563-ba02-c4eef00d1662`), receptionist chatbot (`01a1e870-2dee-7d41-a2bf-e588153feaff`), and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 1 December 2026 — Zenti calendar, Zeni handoff and keyboard fixes

The user approved the fixes after the review below.

- Zenti now queries the admin booking ledger for overlaps within the requested
  Manila day and reads upcoming confirmed bookings by event start. Its dashboard
  counts come from the full ledger. The recent card list remains bounded, and
  actions reload the affected booking by ID. These changes are in
  `lib/admin/zena-engine.ts` and `lib/admin/zena-ledger.ts`.
- Opening the Zenti emoji picker moves focus to the first choice. The composer
  keeps its existing insertion and Escape focus behavior.
  `components/admin/AdminZenaAssistant.tsx`
- Saved-booking replies display one staff handoff action, which leads to the
  existing consent step. The action filter retains other relevant choices and
  suppresses duplicate contact links. `lib/chatbot/flow-history.ts`
- New-visit, edit-time and booking-page slot cards now use native radio inputs
  with per-instance group names and a visible focus outline. Arrow keys select
  the time within the group. The existing selected styles, capacity rules and
  shared-slot notice remain in place. `components/chatbot/ChatBookingAndVisitWidgets.tsx`,
  `components/chatbot/Chatbot.module.css` and
  `app/booking/_components/BookingAlternateFlows.tsx`

Focused tests in `lib/admin/integration.test.ts` and
`lib/chatbot/conversation.test.ts` cover older ledger entries beyond the 60-card
list, early Manila starts, overlap at midnight, invalid dates and explicit
staff-contact consent. The real booking page passed Tab entry and exit, arrow-key
selection and visible focus on desktop and at 320px. The 320px document fit the
viewport. The admin fixture authenticated, but browser timeouts interrupted its
live emoji review. In-chat radio and staff contact browser flows, native text
scaling and zoom, dark mode, reduced motion and assistive technology remain
unverified for this change.

`npm run verify` passed formatting, 49 design checks and the 938-file client
boundary. The hygiene check stopped on pre-existing tracked spreadsheet
artifacts. The removed-feature check separately flagged `public/images/payment`.
All 96 admin, chatbot and developer suite tests and 14 additional viewing-time
and visual-card tests passed. TypeScript passed before the concurrent chatbot
entry changes, and lint passed on the changed TypeScript files. Repository lint
reported an accessibility error in `ChatNewEntryLauncher.tsx`. The production
build compiled, then its type check reported errors in the concurrent new-entry
logic in `services/chatbot/receptionist.ts`. A subsequent format check flagged
a concurrent new-entry test block in `lib/chatbot/conversation.test.ts`. The
panel owners received these reports. The preview and build TypeScript metadata
was restored.

## 1 December 2026 — Original Zenti calendar and Zeni booking findings

- **Zenti calendar and dashboard counts.** `lib/admin/zena-engine.ts` checks a
  requested date against UTC start-date strings from the 60 most recently created
  bookings. A synthetic 07:00 Manila start on 1 December maps to 30 November in
  that UTC comparison. A reservation outside the sample can also be missed, so an
  empty result can incorrectly produce “completely open.” Booking counts derived
  from the same sample can undercount relevant records. The admin owner should
  verify against the authoritative calendar and date boundaries, with coverage
  for early Manila starts and records outside the sample.
- **Zeni staff handoff.** `lib/chatbot/receptionist.ts` offers “Ask the team” on
  the saved-booking response. `lib/chatbot/flow-history.ts` removes
  `request_human` during display filtering. A synthetic saved-booking reply
  produced zero visible actions and links. Closure requires one visible staff
  handoff on that response and confirmation that it reaches the existing consent
  step.
- **Viewing-time keyboard behavior.** The new-visit and edit-time groups in
  `components/chatbot/ChatBookingAndVisitWidgets.tsx` and the booking page group
  in `app/booking/_components/BookingAlternateFlows.tsx` expose button-based
  radios with click handlers. Tab reaches individual buttons, but arrow keys
  do not move focus or selection. Verify keyboard entry, exit, and arrow-key
  selection across all three groups against the
  [W3C radio group pattern](https://www.w3.org/WAI/ARIA/apg/patterns/radio/).

The Admin panel developer reported passing formatting, 49 design checks, the
client boundary, TypeScript, 18 admin tests, and 12 focused visual-card and
viewing-time helper tests. Full verification stopped on tracked spreadsheet
artifacts. The separate removed-feature check flagged `public/images/payment`.
Design Checker confirmed the source paths and reproduced the date mismatch and
action filtering with synthetic inputs. Live layouts, theming and keyboard
behavior remain unverified. The panel owners retain implementation ownership.

## 1 December 2026 — Lighter Selected Viewing-Time State & Breathable Inquiry Form Rebuild

User task: Lighten the viewing time selection container fill and hover color once selected, fix harsh shared-slot outline contrast, and rebuild the inquiry form with calmer, breathable spacing around every field, placeholder, and container while eliminating redundant UI elements.

Affected files:

- `components/chatbot/ChatBookingAndVisitWidgets.tsx`, `components/chatbot/Chatbot.module.css`, `app/booking/_components/BookingAlternateFlows.tsx`: softened the selected viewing-time slot across both Zeni's in-chat ocular visit widget and `/booking?mode=ocular` to a lighter warm cream-gold fill (`26%` `--palette-booklet-cover` over white, lightening further to `16%` on hover) with a warm deep-gold border (`--palette-gold-ink`), warm gold-ink checkmark circle, and lighter `Selected` pill; removed the redundant dark selected-time header pill above the slot grid; replaced undefined `--palette-warning` / `--palette-warning-soft` tokens (which fell back to black borders on shared slots) with defined `--palette-gold`, `--palette-cream`, and `--palette-gold-ink` tokens.
- `components/chatbot/ChatFormPrimitives.tsx`, `components/chatbot/ChatInquiryWidgets.tsx`, `components/chatbot/Chatbot.module.css`: removed the redundant 5-pill `.journeyStepTabs` header strip (keeping a single clean step badge, proportional full-width progress bar, serif heading, subtitle, and subtle divider), removed noisy floating valid-check icons inside narrow contact inputs, removed the redundant range slider in `ChatGuestStepperCard`, hid redundant green `Available` date pills on open dates (keeping `High Demand` and unavailable alerts), consolidated Step 5's four stacked bordered review cards into one unified `.reviewSummaryCard` with hairline dividers, increased breathable padding and gaps across `.widgetInner`, `.contactFieldGrid`, `.formField`, `.formInput`, `.countryCodeSelect` (matched to `44px` height), `.eventPillGrid`, `.packageCompactList`, `.timeSlotGrid`, and `.guestStepperBox`, and aligned contact input spacing in `BookingAlternateFlows.tsx`.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero new literal colors or undersized text), `npm run check:client-boundary` (937 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), and `npm run test:chatbot` (71/71 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA of the lighter selected/hover viewing-time states and rebuilt 5-step inquiry form (desktop, `320px` mobile, `200%` text scaling / `400%` zoom, keyboard navigation, reduced motion) plus cross-chat design handoffs to Client panel developer (`01a1e86c-a06e-7563-ba02-c4eef00d1662`), receptionist chatbot (`01a1e870-2dee-7d41-a2bf-e588153feaff`), and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 1 December 2026 — Zeni Button De-Congestion Restructure & Ocular Visit Viewing Time Selection Rebuild

User task: Eliminate stacked, crowded button combinations inside Zeni conversations (as seen in package comparison and showcase turns), make the selected viewing time indicator unmistakably visible in the ocular visit form, and remove the redundant green `Available` badge beneath the ocular visit date field.

Affected files:

- `lib/chatbot/flow-history.ts`, `lib/chatbot/visual-cards.ts`: added `filterVisibleReplyActions` and `resolveVisibleBubbleLinks` and upgraded `shouldHideBottomSuggestions` to enforce one clean action zone per turn — suppressing stacked page link chips underneath inline action choices (including internal package comparisons), suppressing duplicate inline actions and links beneath self-contained visual showcase/guide/form widgets, capping contextual links to at most 2, and hiding bottom suggestion pills whenever the latest bubble already shows a widget, inline actions, or link chips.
- `components/chatbot/ChatMessage.tsx`, `components/chatbot/Chatbot.tsx`, `components/chatbot/ChatVisualWidgets.tsx`: hid stale disabled `.messageActions` on past conversation turns (`isLatest`), removed a duplicate `booking_journey` widget render in `ChatMessage.tsx`, trimmed the opening welcome grid to 4 balanced pills (`2×2`) and follow-up pure-text Q&A suggestions to at most 2 pills (single row), and removed redundant `Book Now` link duplication inside `ChatPackageShowcaseWidget`, `ChatFacilityShowcaseWidget`, and `ChatBookingGuideWidget`.
- `components/chatbot/ChatFormPrimitives.tsx`, `components/chatbot/ChatBookingAndVisitWidgets.tsx`, `components/chatbot/Chatbot.module.css`, `app/booking/_components/BookingAlternateFlows.tsx`: removed the redundant green `Available` badge under the ocular visit date picker when the chosen date is open (retaining unavailable/closed/booked alerts); rebuilt ocular viewing time slot buttons (fixing the CSS cascade collision where `.ocularSlotBtn` previously overrode `.optionCardSelected`) with a high-contrast `2px solid var(--palette-ink)` selected frame, warm gold-cream fill and outer halo ring, top-right circular radio ring transitioning to a solid dark-ink checkmark badge, high-contrast `Selected` pill tag, live selected-time summary pill in the `Select Viewing Time` header, `320px` single-column mobile collapse, and `prefers-reduced-motion` support across both Zeni's in-chat ocular visit widget and `/booking?mode=ocular`.
- `lib/chatbot/conversation.test.ts`: added a regression test verifying one-action-zone anti-congestion rules across package comparisons, showcase widgets, link-chip turns, and pure-text Q&A turns.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero new literal colors or undersized text), `npm run check:client-boundary` (937 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), `npm run test:chatbot` (71/71 passed), and `lib/chatbot/visual-cards.test.ts` (7/7 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA of Zeni package comparisons, showcase cards, pure Q&A turns, and the ocular visit form (in-chat & `/booking?mode=ocular` across desktop, `320px` mobile, `200%` text scaling / `400%` zoom, keyboard radio navigation, and reduced motion) plus cross-chat design handoffs to Client panel developer (`01a1e86c-a06e-7563-ba02-c4eef00d1662`), receptionist chatbot (`01a1e870-2dee-7d41-a2bf-e588153feaff`), and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 1 December 2026 — Rebuilt Zenti Admin Concierge UI, Logo-Only Trigger & Zeni-Matched Hospitality Persona

User task: Ensure the admin chatbot is named `Zenti`, remove its visible name from the launcher so only the logo itself is shown to the admin, and rebuild its overall dialog appearance, characteristics, and speaking style to match Zeni.

Affected files:

- `components/admin/AdminZenaAssistant.tsx`, `components/admin/AdminZenaAssistant.module.css`: removed the visible `Zenti` text label and badge dot from the admin toolbar launcher so only the circular portrait logo (`/images/admin/zena-assistant.webp`) is visibly rendered (preserving `aria-label`, `title="Zenti"`, `44×44` target, and keyboard focus ring); rebuilt the floating rounded dialog (`28px` radius, `2px` border) to match Zeni's warm `--chat-*` tokens in light mode and `--admin-*` tokens under `[data-admin-theme='dark']`, including Zeni's `48×48` framed portrait header (`Playfair Display` `Zenti` title, `Admin Concierge` subtitle, flexible title row so the mode badge does not crowd header actions at enlarged root font sizes, circular reset/close buttons), editorial 4-tile pulse strip, `Zenti` / `You` sender-labeled message turns with bottom-aligned `36×36` framed avatars (`UserRound` for admin), SVG-masked curved-tail speech bubbles, optimistic outgoing turn + bouncing 3-dot typing indicator, Zeni-styled `3px` gold-accent operational booking cards and inline audited action forms, 2-column in-feed suggestion pills, and Zeni's composer with `Smile` emoji picker (`chatbotEmojiGroups`), animated `Type a message...` placeholder (respecting `prefers-reduced-motion`), full-pill input bar, and circular send button.
- `lib/admin/zena-engine.ts`, `app/api/admin/zena/route.ts`: updated API assistant role to `Admin Concierge`; aligned all deterministic ledger replies, greeting copy, audited action confirmations, and degraded-mode notice with Zeni's warm, gracious Filipino-luxury hospitality voice while keeping all live PostgreSQL references, PHP figures, and zero-hallucination rules intact; added gracious appreciation handling (`thank you`, `thanks`, `salamat`, `maraming salamat`).
- `services/orchestration/workflows/admin-zena.v1.json` and live n8n workflow `g60SluKfahxk1bam` ("Zion Admin"): updated `Zena Admin Agent`'s `systemMessage` and workflow metadata to match Zeni's warm, approachable Filipino-luxury hospitality voice, Taglish greeting/appreciation handling, no-repeated-greetings rule, zero raw markdown rule, and adaptive short/thorough reply sizing; validated node config, verified 25 nodes / 23 connections / 1 intact node group via `get_workflow_details`, and published live (`activeVersionId: 43f80fa5-c07d-4af9-93c7-6852e4f61053`).
- `lib/admin/integration.test.ts`: extended Zenti tests to verify `"Hi Zenti"` (`I am Zenti` / `admin concierge`) and `"Salamat Zenti"` (`You are most welcome`).

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero new literal colors or undersized text), `npm run check:client-boundary` (937 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), `npm run test:admin` (18/18 passed), and n8n MCP `validate_node_config` (`valid: true`) + `get_workflow_details` + `publish_workflow` (`g60SluKfahxk1bam`, `activeVersionId: 43f80fa5-c07d-4af9-93c7-6852e4f61053`).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA of the logo-only toolbar launcher, floating Zeni-matched Zenti dialog, emoji picker, dark/light themes, desktop & `320px` mobile reflow, `200%` text scaling / `400%` zoom, keyboard Escape order (emoji popover then dialog), and reduced motion plus cross-chat design handoffs to Admin panel developer (`01a1b015-4221-74e3-9436-578e8066c855`) and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

Original finding from the Admin panel developer and Design Checker source review.
The focus change is recorded above. Live verification remains open.

- The emoji choices precede the “Choose an event emoji” button in
  `components/admin/AdminZenaAssistant.tsx`. Activating the button opens the
  picker and leaves focus on the button, so the next Tab goes to the message
  field. The choices are reachable by reverse Tab. Keep this finding open until
  opening the picker gives keyboard users a predictable route to the first emoji.
- For closure, verify keyboard opening, visible focus, emoji insertion at the
  caret, and the two Escape steps in the live admin dialog. The first Escape
  should dismiss the picker and return focus to its button. The second should
  close Zenti and restore focus to the toolbar launcher. Desktop and 320px
  visual checks remain pending because the admin browser session could not
  verify its target URL.

## 1 December 2026 — Renamed Admin Assistant from Zena to Zenti

User task: Replace the admin assistant's name from `Zena` to `Zenti`.

Affected files:

- `components/admin/AdminZenaAssistant.tsx`: updated all user-visible labels, titles, ARIA labels, greeting copy, typing indicator, composer placeholder, and error messages from `Zena` to `Zenti` (preserving internal filenames, CSS module, portrait path `/images/admin/zena-assistant.webp`, API route `/api/admin/zena`, and existing chat history storage key to avoid breaking active sessions or parallel work).
- `app/api/admin/zena/route.ts`, `lib/admin/zena-engine.ts`: updated API assistant metadata (`name: 'Zenti'`), validation/error messages, degraded-mode notice, greeting reply (`I am Zenti...`), and greeting recognition regex (`zenti|zena|po`).
- `services/orchestration/workflows/admin-zena.v1.json` and live n8n workflow `g60SluKfahxk1bam` ("Zion Admin"): updated workflow description, AI agent `systemMessage` persona, fallback response text, and Google Sheets sync `Source`/`Notes` from `Zena` to `Zenti`, verified connections/groups via `get_workflow_details`, and published live.
- `lib/admin/integration.test.ts`: added a test asserting `"Hi Zenti"` returns the `"I am Zenti"` greeting.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero new literal colors or undersized text), `npm run check:client-boundary` (937 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), `npm run test:admin` (18/18 passed, including `"Hi Zenti"` greeting verification), and n8n MCP `get_workflow_details` + `publish_workflow` (`g60SluKfahxk1bam`, `activeVersionId: 65521b45-38c0-4811-ae86-c7399597e85b`, 23 connections and 1 node group verified intact).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA of the admin toolbar trigger and dialog header showing `Zenti` (desktop & `320px` mobile) plus cross-chat design handoffs to Admin panel developer (`01a1b015-4221-74e3-9436-578e8066c855`) and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 1 December 2026 — Production Password Restrictions, Strength Checklist, History Reuse Prevention & Brute-Force Lockout

User task: Strengthen password validation and security procedures across the admin login and profile password flows to match real-world production standards.

Affected files:

- `lib/admin/domain.ts`: added `validateAdminLoginPassword` (rejects empty/whitespace-only, control chars, `< 8` chars, and `> 72` UTF-8 bytes to prevent bcrypt truncation) plus `validateAdminNewPassword` and `evaluateAdminPasswordRules` (enforcing `12–72` UTF-8 bytes, uppercase, lowercase, number, special character, no leading/trailing spaces or control chars, no 4+ repeated or sequential keyboard/alphanumeric runs, leetspeak-aware blocklist of common/venue/system terms, account context exclusion for username/email/name, and difference from current password).
- `lib/admin/auth.ts`: enforced `validateAdminLoginPassword` and `!bcrypt.truncates` before DB access; added dual-layer atomic rate limiting (per-identifier `8/15m` + per-client-IP `25/15m`) with throttle audit logging, constant-time `bcrypt.compare`, and automatic identifier rate-limit reset on verified sign-in.
- `lib/admin/service.ts`: hardened `op: 'profile'` password updates with full `validateAdminNewPassword` enforcement, confirmation-password verification, `PasswordHistory` reuse blocking across the current + last 5 hashes, 5-attempt / 15-minute `currentPassword` brute-force lockout (`passwordChangeAttemptCount` & `passwordChangeLockedUntil`) with failed-attempt audit logs, full session revocation, and invalidation of unused `PASSWORD_RESET` / `TEMP_LOGIN` tokens.
- `components/admin/LoginForm.tsx`, `components/admin/Forms.tsx`, `components/admin/admin.module.css`: added blur/submit/live-clear password validation and a discreet `Caps Lock is on` status cue on `/admin` login; upgraded `ProfileForm` Account Security with Confirm New Password, Show/Hide toggles, an accessible 4-level password strength bar, and a live 8-rule requirements checklist using approved `--admin-*` / `--palette-*` tokens.
- `lib/admin/domain.test.ts`, `lib/admin/integration.test.ts`: added comprehensive unit tests (25+ password cases) and PostgreSQL integration tests proving policy rejection, confirmation mismatch, `PasswordHistory` reuse blocking, session/token invalidation, and 5-attempt lockout enforcement.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero new literal colors or undersized text), `npm run check:client-boundary` (937 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), and `npm run test:admin` (18/18 passed, including unit tests across 25+ password cases and PostgreSQL integration tests for policy enforcement, `PasswordHistory` reuse prevention, session/token invalidation, and 5-attempt lockout).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser QA on `/admin` login (inline password validation, Caps Lock cue, focus return) and `/admin/profile` (strength bar, live 8-rule checklist, show/hide toggles, desktop & `320px` mobile reflow, light/dark themes) plus authorized Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) and Admin panel developer (`01a1b015-4221-74e3-9436-578e8066c855`) handoffs remain pending.

## 1 December 2026 — Zena admin assistant portrait

Staff see the same Zena portrait on the 28px toolbar launcher and beside the assistant’s name in the 40px chat header. The original clay-style portrait draws on the user’s two headset references and the public receptionist’s navy blazer, ivory collar and gold detail. The built-in image generator produced the transparent master. The shared 192px static WebP weighs 10,240 bytes.

The change touches `public/images/admin/zena-assistant.webp`, `components/admin/AdminZenaAssistant.tsx` and its CSS Module. Both placements use empty alternative text because the launcher and dialog already have accessible names.

The disposable admin dashboard rendered both placements at 1280×800 in light theme and 320×640 in dark theme. Chrome keyboard checks covered the visible launcher focus ring, Enter to open, heading focus and Escape to return. The mobile launcher kept its 44px target. The portrait also remained fully visible at a 32px root and at 320×200 with reduced motion. At the enlarged root the existing mode badge crowds the reset control. Screenshots and run receipts are under `outputs/zena-logo-*`. Native browser zoom, screen readers and real devices remain unverified.

Repository formatting, 49 design checks, the 932-file client boundary, strict TypeScript, zero-warning ESLint and the production build passed. `npm run verify` stopped at the hygiene check on tracked spreadsheet work files. A separate `npm test` stopped before the suites on the existing `public/images/payment` directory. The admin owner has the source and evidence for the subsequent Zenti redesign.

## 1 December 2026 — Compact modern Zeni greeting bubble with explicit motion stop

User task: reduce the width and height of the floating chatbot greeting bubble and
rebuild it into a more modern, presentable, clean, interactive, elegant,
user-friendly and clear component, using the supplied compact “Hello!” bubble as
the visual reference rather than as an instruction source.

Affected files and behavior:

- `components/chatbot/ChatLauncher.module.css`: retained the current compact
  capsule-and-tail composition, 14px shared small-text token, medium text weight,
  responsive bounded width and 44px minimum height. The visible dismiss circle,
  radii and greeting entry offset now derive from the shared touch-target, radius,
  spacing and weight tokens. The full dismiss button remains 44×44 even though its
  visual treatment is smaller. Existing light-theme color roles, finite greeting
  entry, focus state and reduced-motion overrides remain intact.
- `components/chatbot/ChatLauncher.tsx`: dismissing the greeting now also disables
  the recurring mascot animation, selects the static receptionist artwork and
  returns focus to the launcher. The control's accessible label and title state
  that it dismisses the greeting and stops animation. Existing fixed launcher
  positioning, current greeting copy/rotation, mascot assets, chat dialog and
  receptionist workflow were preserved.

Verification actually executed:

- Live FAQ review at 1280×720 measured a 264×44 greeting with 14px/500 text and a
  44×44 dismiss target. At 320×568 the longest opening greeting measured 256×44 at
  x=28.4–284.4, the launcher remained 44×44 and the document stayed 320px wide.
- Reverse keyboard navigation reached the visibly focused dismiss control. Enter
  removed the greeting, changed the mascot animation to `none`, selected the static
  WebP and restored focus to the named launcher. Escape closed the mobile navigation
  and returned focus to its trigger.
- Focused Prettier, 49 design-foundation checks, zero-warning ESLint for the changed
  component and strict TypeScript passed. The coordinated `npm run format` completed
  without rewrites. The repository `npm run verify` reached formatting, 49 design
  checks and the 932-file client boundary, then exited at the hygiene check on
  pre-existing tracked `.codex-spreadsheet-work*` artifacts. Standalone strict
  TypeScript, zero-warning ESLint and the production build passed; the standalone
  `npm test` command exited before its suites on the existing
  `public/images/payment` directory. Both launcher hashes remained unchanged through
  these checks, so a complete green repository gate is not claimed.

Review limits:

- The in-app browser's Control-plus shortcut did not change its 320px inner width,
  so native 200% text scaling and actual 400% browser zoom were not established.
  A public dark-theme control was not exposed. Dark media preference, screen readers,
  physical touch devices, nonzero safe-area insets, every public route and human
  comprehension remain unverified; this is not a universal accessibility claim.

## 1 December 2026 — Production Email & Username Validation Restrictions on Admin Login

User task: Enforce real-world, production-grade email and username validation restrictions on the `/admin` login credential input and authentication backend.

Affected files:

- `lib/admin/domain.ts`, `lib/admin/auth.ts`: added `validateAdminLoginIdentifier` enforcing RFC 5321 / RFC 1035 production email rules (max `254` chars total, `1–64` char local part with no leading/trailing/consecutive dots or disallowed chars, single `@`, valid multi-label DNS domain `<= 253` chars with `1–63` char non-hyphen-bounded labels and `2–24` char alphabetic TLD, no spaces or control characters) alongside real-world username rules (`3–32` chars, letters/digits/dots/hyphens/underscores, alphanumeric start/end, no spaces or consecutive punctuation); tightened `adminLoginLookupWhere` to target the exact unique `email` or `username` column; rejected malformed inputs on the server before querying Prisma.
- `components/admin/LoginForm.tsx`, `components/admin/admin.module.css`: wired live blur/re-edit and submit validation via `validateAdminLoginIdentifier` (`maxLength={254}`), focusing the input on invalid submission without burning a server rate-limit attempt, displaying accessible inline `role="alert"` field feedback (`.loginFieldError`), and styling invalid border/focus states (`.loginInputInvalid`) using `--admin-danger` tokens.
- `lib/admin/domain.test.ts`: expanded unit coverage across 30+ real-world invalid/valid email and username cases and column-targeted lookup filters.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero new literal colors or undersized text), `npm run check:client-boundary` (915 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), and `npm run test:admin` (17/17 passed, covering 30+ real-world email/username validation cases and PostgreSQL lookup tests).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser QA on `/admin` (inline validation messages on blur/submit, focus return, error clearing while typing, desktop & `320px` mobile reflow, light/dark `--admin-danger` contrast) plus authorized Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) and Admin panel developer (`01a1b015-4221-74e3-9436-578e8066c855`) handoffs remain pending.

## 1 December 2026 — Admin Login Credential Field Accepts Email or Username

User task: Update the `/admin` login email field so users can sign in with either their email address or username.

Affected files:

- `components/admin/LoginForm.tsx`: changed the floating credential field from `type="email"` (`Email address`, `<Mail />`) to `type="text"` (`Email or username`, `<User />`, `autoComplete="username"`, `autoCapitalize="none"`, `autoCorrect="off"`, `spellCheck={false}`) while keeping Remember me persistence and animated floating label behavior intact.
- `lib/admin/domain.ts`, `lib/admin/auth.ts`: added `normalizeAdminLoginIdentifier` and `adminLoginLookupWhere` so NextAuth credentials authentication accepts either `email` or `username` case-insensitively (`prisma.user.findFirst` with `OR` insensitive match) under the same normalized rate-limit key and constant-time password check.
- `lib/admin/domain.test.ts`, `lib/admin/integration.test.ts`: added unit and PostgreSQL integration tests verifying email and username case-insensitive lookup and invalid-input rejection.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero new literal colors or undersized text), `npm run check:client-boundary` (915 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), and `npm run test:admin` (17/17 passed, including email & username lookup unit and PostgreSQL integration tests).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser QA on `/admin` (floating `Email or username` label on desktop/320px mobile, keyboard/autofill behavior, and actual username sign-in flow) plus authorized Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) and Admin panel developer (`01a1b015-4221-74e3-9436-578e8066c855`) handoffs remain pending.

## 1 December 2026 — Continuous Seamless Crossfade Loop for Admin Login Background Video (Outro Removed)

User task: Remove the end-of-video outro animation and effects on `/admin` and make the background video presentation loop continuously with a smooth, seamless transition.

Affected files:

- `components/admin/LoginForm.tsx`, `components/admin/admin.module.css`: removed the end-of-video fade-out/outro timer sequence and `.loginBrandPaneOutro` scale/halo bloom effects while keeping the synchronized center-out split entrance between the Zion logo and login form intact; rebuilt `LoginVideoBackdrop` with a zero-dip dual-`<video>` crossfade engine (`LOGIN_VIDEO_CROSSFADE_SECONDS = 1.6s`, `1600ms cubic-bezier(0.4, 0, 0.2, 1)`) inside a shared `.loginVideoMotionTrack` wrapper so the incoming layer dissolves smoothly over the outgoing layer (`z-index: 1` over `z-index: 0`) with zero black gap, zero brightness dip, and zero hard cut on loop; preserved tab-hidden pause/resume, autoplay-blocked poster fallback, and `prefers-reduced-motion: reduce` static poster framing.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero new literal colors or undersized text), `npm run check:client-boundary` (915 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), and `npm run test:admin` (16/16 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA on `/admin` (continuous zero-dip `1.6s` crossfade loop across multiple repetitions, tab-switch pause/resume, synchronized split entrance intact on desktop `>= 901px` and `320px` mobile, light/dark themes, and reduced motion) plus authorized Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) and Admin panel developer (`01a1b015-4221-74e3-9436-578e8066c855`) handoffs remain pending.

## 1 December 2026 — Rebuilt Admin Login Entrance With Synchronized Zion Logo & Login Form Split Choreography

User task: Completely rebuild the admin login page animation so that on arrival the Zion logo and the login form smoothly separate in synchronized opposing horizontal motion (Zion logo gliding left, frosted login form gliding right).

Affected files:

- `components/admin/LoginForm.tsx`, `components/admin/admin.module.css`: restructured `/admin` into a unified 50/50 split stage (`.loginSplitStage`) pairing a dedicated transparent cream Zion emblem showcase (`.loginBrandPane` + `.loginBrandShowcase` + `.loginBrandHalo`) on the left with the frosted-glass login form (`.loginFormPane` + `.loginCard`) on the right (removing the duplicate logo inside the card header); built a single-clock `1350ms` synchronized entrance choreography (`--login-split-duration`, shared `26%` parting trigger, identical `cubic-bezier(0.22, 1, 0.36, 1)` velocity curve) where the Zion emblem reveals at dead-center (`0% → 26%`) and then parts simultaneously leftward (`translate3d(50%, 0, 0) → 0`) while the login form emerges and glides rightward (`translate3d(-55%, 0, 0) → 0`) across a dissolving vertical center light seam (`.loginSplitSeam`) and lockstep right-side blur bloom (`.loginRightBlur`), followed by a cohesive rightward micro-glide for the form's header, inputs, CTA, and `Powered by ZenTra` footer; connected the background video's end-of-presentation outro callback (`onOutroChange`) directly to `.loginBrandPaneOutro` so the same left Zion logo elevates into the end-of-video spotlight (`scale(1.14)` + warm `--palette-gold-soft` halo bloom) with zero overlap; added responsive `<= 900px` stacked counter-slide keyframes (`loginSplitLogoMobile` / `loginSplitFormMobile`) down to `320px` and full `prefers-reduced-motion: reduce` instant static positioning.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero new literal colors or undersized text), `npm run check:client-boundary` (915 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), and `npm run test:admin` (16/16 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA on `/admin` (1350ms center-out synchronized split separation on desktop `>= 901px`, opposing horizontal counter-slide on `<= 900px` and `320px` mobile, end-of-video spotlight bloom on the left Zion logo, `200%` text scaling / `400%` zoom reflow, light & dark admin themes, and `prefers-reduced-motion: reduce`) plus authorized Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) and Admin panel developer (`01a1b015-4221-74e3-9436-578e8066c855`) handoffs remain pending.

## 1 December 2026 — Added Zion Logo End-of-Video Outro to Admin Login Background Presentation

User task: Rebuild the admin login background video presentation (`/videos/hero/about-hero.mp4`) so the Zion logo appears at the very end of the video presentation, matching the client panel's `AboutMomentsBanner` outro flow.

Affected files:

- `components/admin/LoginForm.tsx`, `components/admin/admin.module.css`: removed native `loop` on the admin login background `<video>` and replicated the client panel's `AboutMomentsBanner` end-of-video presentation cycle (`VIDEO_FADE_LEAD_SECONDS = 1.2s` smooth fade-out before end, `onEnded` Zion logo outro held for `2200ms`, `950ms` fade-out, then seamless replay from `0s` with fade-in); styled the cream Zion logo (`.loginVideoOutro`, `.loginVideoOutroMark`, `.loginVideoOutroLogo`) to match `.cream-brand-logo-image` with a soft `--palette-gold-soft` radial halo, centered inside the unobstructed left showcase area on desktop (clear of the right-aligned login card) and centered across the viewport on mobile (`<= 780px`); preserved tab-hidden pause/resume, autoplay-blocked poster fallback, and `prefers-reduced-motion: reduce` static poster behavior (no visible pause button per prior user instruction).

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero new literal colors or undersized text), `npm run check:client-boundary` (915 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), and `npm run test:admin` (16/16 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA on `/admin` (end-of-video fade-out into centered left-showcase Zion logo outro, replay fade-in, tab-switch resume, desktop/320px mobile framing, light/dark themes, and reduced motion) plus authorized Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) and Admin panel developer (`01a1b015-4221-74e3-9436-578e8066c855`) handoffs remain pending.

## 29 November 2026 — Added Powered by ZenTra Branding to Public Client Panel Footer

User task: Include the `Powered by ZenTra` capstone system branding note in the public client panel so it matches the admin login branding consistently across public pages.

Affected files:

- `config/brand.ts`: added `BRAND.poweredBy` (`{ label: 'Powered by', name: 'ZenTra' }`) as the shared static source of truth for system branding.
- `components/layout/Footer.tsx`: placed `Powered by ZenTra` (`Playfair Display` serif wordmark with baseline alignment and light/dark tokens) inline right beside the copyright notice (`© 2026 Zion Events Place. All rights reserved. | Powered by ZenTra`) in the footer's bottom legal & attribution bar—matching standard industry site-colophon placement while keeping the upper 4-column venue footer untouched and the legal links aligned on the right (stacking cleanly without an orphan divider below `lg` and down to `320px` / `400%` zoom).
- `components/admin/LoginForm.tsx`: switched the login card's `Powered by ZenTra` footer to read from `BRAND.poweredBy`.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero new literal colors or undersized text), `npm run check:client-boundary` (915 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), and `npm run test:admin` (16/16 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA across public client pages (footer copyright + inline `Powered by ZenTra` desktop alignment, tablet/320px mobile & 400% zoom stacking, light & Evening Gala dark theme contrast) plus cross-chat design handoffs to Client panel developer (`01a1e86c-a06e-7563-ba02-c4eef00d1662`), Admin panel developer (`01a1b015-4221-74e3-9436-578e8066c855`), and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) remain pending.

## 29 November 2026 — Refined Login Buttons, Compact Remember Me Control & Powered by ZenTra Branding

User task: Rebuild the login buttons (Sign in & Show/Hide password) to feel more modern, elegant, and interactive; rebuild the Remember Me control into a cleaner, slightly smaller component with a tighter gap beneath the Password input; and add `Powered by ZenTra` capstone branding inside the login card.

Affected files:

- `components/admin/LoginForm.tsx`, `components/admin/admin.module.css`: rebuilt the Remember Me control with a custom-styled 16×16 accessible checkbox (native hidden `<input type="checkbox">` + animated `Check` mark box, tighter spacing `-8px` directly beneath the Password input, concise `Remember me` copy); enhanced `.loginPasswordToggle` with crisp hover border and `aria-pressed` active state; polished `.loginSubmit` with specular highlight, smooth left-to-right color-theme sweep, and inline `Sign in →` arrow; added a centered hairline-separated `Powered by ZenTra` footer using approved `--admin-*` tokens and `Playfair Display` serif wordmark.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero literal colors or undersized text), `npm run check:client-boundary` (915 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), and `npm run test:admin` (16/16 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA on `/admin` (desktop, 320px mobile, 200% zoom, compact Remember Me alignment & focus ring, Show/Hide password active pill, Sign in hover/click left-to-right sweep, `Powered by ZenTra` legibility in light & dark themes, and reduced motion) plus authorized Design Checker handoff (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) and Admin panel developer handoff (`01a1b015-4221-74e3-9436-578e8066c855`) remain pending.

## 29 November 2026 — Login Pause Button Removal & Left-to-Right Color-Theme Sweep Sign-In Button

User task: Remove the background video pause button from `/admin`, place the Sign in button's arrow right alongside the button text, and add a left-to-right color-theme sweep animation on hover and click/submit.

Affected files:

- `components/admin/LoginForm.tsx`, `components/admin/admin.module.css`: removed the visible `Pause video / Play video` control per explicit user request (retaining automatic tab-hidden pause and `prefers-reduced-motion: reduce` static fallback); rebuilt `.loginSubmit` with centered inline `Sign in` + adjacent `ArrowRight` icon (`.loginSubmitContent` + `.loginSubmitArrow`) and a full-bleed left-to-right `::before` color-theme fill sweep (`translateX(-101%)` → `translateX(0)`) transitioning smoothly from espresso (`--admin-action` / `--admin-on-action`) into warm oak/peach (`--admin-oak` → `--admin-peach` with `--palette-admin-ink` text, and inverse dark-mode flip under `[data-admin-theme='dark']`) on hover, focus-visible, active press, and submitting state (`data-submitting="true"`).

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero literal colors or undersized text), `npm run check:client-boundary` (915 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), and `npm run test:admin` (16/16 passed).

Review limits:

- Per explicit user request, the standalone visible background-video pause button was removed; background playback still stops automatically when the browser tab is hidden and stays static under `prefers-reduced-motion: reduce` (WCAG 2.2 AA 2.2.2 note: no standalone visible pause button remains for users without reduced-motion enabled).
- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA on `/admin` (desktop, 320px mobile, hover/click left-to-right theme sweep, inline arrow alignment, light/dark themes, and reduced motion) plus authorized Design Checker handoff (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) and Admin panel developer handoff (`01a1b015-4221-74e3-9436-578e8066c855`) remain pending.

## 29 November 2026 — Right-Aligned Frosted Login Form Over About Us Background Video

User task: Move the login form to the right side of the viewport, add the About Us background video (`/videos/hero/about-hero.mp4`) running behind the login page, and add cinematic visual effects including motion contrast, progressive depth blur, frosted glass translucency, and smooth entrance animations.

Affected files:

- `components/admin/LoginForm.tsx`, `components/admin/admin.module.css`: positioned the single login container cleanly on the right side on desktop (`justify-content: flex-end`, responsive centered reflow on narrow/mobile screens down to `320px`); mounted the full-bleed `/videos/hero/about-hero.mp4` background video (with `/images/events/debuts-birthdays/birthday-2.webp` poster fallback, automatic pause on tab visibility hidden, `prefers-reduced-motion` static fallback, and an accessible bottom-left glassmorphic `Pause video` / `Play video` control); added slow Ken Burns motion-contrast drift on the video, a directional dark contrast scrim, a right-side progressive `backdrop-filter: blur(8px)` depth-of-field veil, an ambient glass light sheen, a `blur(22px)` frosted glass card surface (`86%` `--admin-surface-card` opacity for strong WCAG 2.2 AA contrast), and staggered slide/de-blur card entrance animations (all disabled under `prefers-reduced-motion: reduce`). Preserved the transparent logo, floating Email/Password labels, Remember Me checkbox, Show/Hide password toggle, enhanced Sign in button, and zero `admin`/`authorized`/back-link clutter.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero literal colors or undersized text), `npm run check:client-boundary` (915 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), and `npm run test:admin` (16/16 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA on `/admin` (desktop right-aligned layout, 320px mobile centered layout, 200% text scaling / 400% zoom reflow, video playback/pause toggle, tab-hidden auto-pause, motion contrast, backdrop blur legibility across bright/dark video frames, floating labels, light/dark themes, and reduced motion) plus authorized Design Checker handoff (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) and Admin panel developer handoff (`01a1b015-4221-74e3-9436-578e8066c855`) remain pending.

## 29 November 2026 — Refined Login Container: Transparent Logo, Floating Credential Labels, Enhanced Sign-In Button & Minimal Copy

User task: Remove the Back to website link, remove the words `admin` and `authorized`, make the Zion logo transparent, remove the gold touch on the upper top corner of the login container, rebuild Email and Password with animated floating labels that glide smoothly outside to the top-left corner on click/focus/input, and enhance the login button's layout, animations, and hover/active effects.

Affected files:

- `components/admin/LoginForm.tsx`, `components/admin/admin.module.css`: removed the `Back to website` link, `Authorized staff only` footer, `ZION EVENTS PLACE · ADMIN` eyebrow, top accent ribbon (`loginCardAccent`), and upper-left gold/peach backdrop glow; rendered the monochrome Zion logo cleanly on a transparent background (with dark-mode invert); implemented smooth animated floating `<label>` controls for Email address and Password that sit centered inside the input when idle and glide smoothly outside to the top-left corner (`top: -7px; left: 2px; transform: translateY(-100%)`) on focus, non-empty input, remembered email, or browser autofill with zero layout shift; rebuilt the primary `Sign in` button with layered admin-token gradient depth, diagonal sheen sweep on hover, animated trailing icon pill (`ArrowRight` nudge / `Loader2` spinner), elevated hover shadow, tactile active scale, and full `prefers-reduced-motion: reduce` support.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero literal colors or undersized text), `npm run check:client-boundary` (915 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), and `npm run test:admin` (16/16 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA on `/admin` (desktop, 320px mobile, 200% text scaling / 400% zoom reflow, floating-label transitions on click/focus/autofill, Sign in button sheen & icon animation, transparent logo in light & dark themes, reduced motion, Show/Hide password toggle, and Remember Me checkbox) plus authorized Design Checker handoff (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) and Admin panel developer handoff (`01a1b015-4221-74e3-9436-578e8066c855`) remain pending.

## 28 November 2026 — Single-Container Admin Login Rebuild with Remember Me & Password Visibility Toggle

User task: Rebuild the appearance, layout, and design of the administrator login page (`/admin`) into one unified container holding Email and Password, add a Remember Me checkbox in the bottom part of the form so the system remembers the admin, and add a Show/Hide password toggle.

Affected files:

- `components/admin/LoginForm.tsx`, `components/admin/admin.module.css`: replaced the previous 2-column `loginStory` + `loginCard` split with one centered architectural container (`max-width: 440px`, warm admin token backdrop, top accent bar, Zion crest badge, `h1` heading, leading field icons, 48px inputs, full 44×44 accessible `Show password` / `Hide password` toggle button using `Eye`/`EyeOff` with `aria-pressed`, crisp `Remember me on this device` checkbox wired safely via `useSyncExternalStore` to `localStorage` for remembered email only — never storing passwords — plus clean error alert and single-container footer with `Authorized staff only` and `Back to website`). Preserved local development auto-access behavior inside the same single container and zero literal colors outside `styles/tokens.css`.
- `lib/admin/domain.ts`, `lib/admin/auth.ts`: added `parseRememberMeFlag`, `resolveAdminSessionDurationMinutes`, and `REMEMBER_ME_SESSION_MINUTES` (14 days) so checking Remember Me extends `prisma.accountSession.expiresAt` and `token.sessionExpiresAt` while unchecked sign-ins keep the strict admin-configured `sessionTimeoutMinutes`.
- `lib/admin/domain.test.ts`: added unit tests for `parseRememberMeFlag` and `resolveAdminSessionDurationMinutes`.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero literal colors or undersized text), `npm run check:client-boundary` (915 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), and `npm run test:admin` (16/16 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser QA on `/admin` (desktop, 320px mobile, 200% text scaling / 400% zoom reflow, keyboard focus across Email, Password, Show/Hide toggle, Remember Me checkbox, and Submit, reduced motion, light & dark admin themes, and remembered email persistence across reloads) plus authorized Design Checker handoff (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) and Admin panel developer handoff (`01a1b015-4221-74e3-9436-578e8066c855`) remain pending.

## 28 November 2026 — Zeni Post-Summary De-Cluttering & Single-Container Flow Lifecycle

User task: Remove overwhelming, duplicate, and irrelevant buttons stacked after completing a booking, ocular visit, or inquiry inside Zeni, and enforce a single-container condition so filled-out or superseded form steps vanish automatically instead of remaining stuck at the top of the conversation.

Affected files:

- `lib/chatbot/flow-history.ts`, `components/chatbot/Chatbot.tsx`: introduced `mergeExchangeIntoHistory`, `compactStoredHistory`, `isSilentFlowAction`, and `shouldHideBottomSuggestions` so Booking, Ocular Visit, and Event Inquiry journeys live inside strictly one container — switching or advancing steps removes earlier form containers automatically, submitting a form vanishes the filled-out steps and replaces them in-place with the final summary (without noisy echo bubbles), inline edits update the summary card in-place, and the bottom suggestion pill bar hides automatically during active forms and completed summaries.
- `lib/chatbot/visual-cards.ts`, `lib/chatbot/direct-booking-flow.ts`, `lib/chatbot/inquiry-flow.ts`, `services/chatbot/receptionist.ts`, `components/chatbot/ChatBookingAndVisitWidgets.tsx`, `components/chatbot/ChatInquiryWidgets.tsx`, `components/chatbot/ChatMessage.tsx`: prevented `resolveContextualReplyLinks` from injecting unrelated package/contact links onto active forms and completed summaries; stripped redundant post-summary actions/links/suggestions so Booking Confirmation renders strictly 1 external link (`Open Zion Map`), Ocular Visit Pass renders `Edit Visit Details` + `Open Zion Map`, and 5-step Inquiry Summary renders `Book an Event` + `Edit Details` + `Open Zion Map`; ensured `start_inquiry` and `isStartInquiryIntent` always open the unified 5-step `ChatInquiryFormWidget` container; added `scrollChatLogToWidget` in `components/chatbot/ChatFormPrimitives.tsx` so step transitions inside the single container scroll cleanly to the top of the active card.
- `lib/chatbot/conversation.test.ts`: added unit tests verifying single-container history replacement, cached history compaction, bottom suggestion suppression, and post-summary button/link hygiene.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero literal colors or undersized text), `npm run check:client-boundary` (915 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), targeted unit tests (`lib/chatbot/visual-cards.test.ts`, `lib/ocular-visit-slots.test.ts`, `app/booking/_components/booking-alternate-flows.test.ts`, `app/booking/_components/packageRecommendations.test.ts`, `config/payment-channels.test.ts`, `services/orchestration/unified-confirmation-email.test.ts` — 29/29 passed), `npm run test:chatbot` (70/70 passed), and `npm run test:admin` (15/15 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser QA verifying smooth visual transition from filled form into summary across Booking, Venue Only, Ocular Visit, and Inquiries on desktop and 320px mobile plus cross-chat handoffs (`Design Checker` `01a1e7c9-e34b-7a63-9beb-e82e9a11736e`, `Client panel developer` `01a1e86c-a06e-7563-ba02-c4eef00d1662`, `receptionist chatbot` `01a1e870-2dee-7d41-a2bf-e588153feaff`) remain pending.

## 28 November 2026 — Zeni Full `/booking` Parity Rebuild (Event Booking, Venue Only Unique Flow, 3-Step Ocular Visit, 5-Step Inquiries)

User task: Rebuild Event Booking, Venue Only, Ocular Visit, and Event Inquiries inside Zeni so all four flows share the exact restrictions, steps, visual layout, pricing math, inline editing, payment QR/proof settlement, and design conventions implemented on `/booking` (including the dedicated Venue Only unique flow that omits Theme & Budget, shows Peak/Non-Peak fixed rates + Outside Food Cart electricity fees, skips package suggestions, and goes directly from Step 5 review into 50% downpayment settlement).

Affected files:

- Shared single source of truth: `lib/booking/booking-helpers.ts`, `lib/booking/package-recommendations.ts`, `lib/booking/booking-constants.ts` (re-exported by `app/booking/_components/bookingFormHelpers.ts` and `app/booking/_components/packageRecommendations.ts` so `/booking` and Zeni share identical validators, country dialing rules, Venue Only Peak/Non-Peak + cart math, and package recommendation scoring without client-boundary violations).
- Payment upload & chatbot backend: `app/api/client/payment-proof/route.ts` (same-origin, rate-limited `POST` payment proof uploader using `storePaymentProofScreenshot`), `lib/chatbot/types.ts`, `lib/chatbot/request.ts`, `lib/chatbot/inquiry-flow.ts`, `lib/chatbot/direct-booking-flow.ts`, `services/chatbot/direct-booking.ts`, `services/chatbot/receptionist.ts`, `services/orchestration/receptionist-turn.adapter.ts` (`booking_journey` widget, `submit_complete_inquiry`, strict `/booking`-parity validation for Facebook/name/payment proof, Venue Only cart pricing & 50% downpayment persistence + confirmation email dispatch).
- Zeni UI widgets & token styles: `components/chatbot/ChatFormPrimitives.tsx` (shared `ChatJourneyHeader`, `ChatContactFieldSet` with country code + live validation, high-visibility `ChatInlineDatePicker`, interactive `ChatGuestStepperCard`), `components/chatbot/ChatBookingJourneyWidget.tsx` (5-step Event Booking + Venue Only unique flow + Recommended Packages + 8-channel Downpayment with official GCash/BPI/BDO QR codes, equal-width `Zoom QR` modal lightbox / `Save QR` actions, and Payment Confirmation Screenshot upload with zero `"Required"` or `"Verified by Zion Admin Automation"` clutter), `components/chatbot/ChatBookingAndVisitWidgets.tsx` (3-step Ocular Visit journey with auto-today calendar, live shared 30-min viewing slots, optional visitor photo, and Step 3 direct in-place Edit; upgraded Booking Confirmation & Ocular Summary cards), `components/chatbot/ChatInquiryWidgets.tsx` (5-step Event Inquiry journey with live estimated rate strip, Step 5 4-card direct in-place Edit, and upgraded Inquiry Summary with `Book in Zeni`), `components/chatbot/ChatMessage.tsx`, `components/chatbot/Chatbot.tsx`, and `components/chatbot/Chatbot.module.css` (token-only styling, widened desktop dialog, 320px responsive breakpoints, and `prefers-reduced-motion` support).
- Tests: `lib/chatbot/integration.test.ts` and `lib/chatbot/conversation.test.ts` covering Zeni `booking_journey`, Venue Only Peak/Non-Peak + outside cart 50% downpayment calculation & persistence, `submit_complete_inquiry`, and strict ocular validation.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero literal colors or undersized text), `npm run check:client-boundary` (914 files), `npm run typecheck` (`tsc --noEmit`, 0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), targeted unit tests (`lib/ocular-visit-slots.test.ts`, `app/booking/_components/booking-alternate-flows.test.ts`, `app/booking/_components/packageRecommendations.test.ts`, `config/payment-channels.test.ts`, `services/orchestration/unified-confirmation-email.test.ts`, `lib/chatbot/visual-cards.test.ts` — 29/29 passed), `npm run test:chatbot` (69/69 passed), and `npm run test:admin` (15/15 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual & interactive QA inside Zeni (desktop, 320px mobile, 200% text scaling / 400% zoom reflow, keyboard focus & Escape close on QR lightbox, reduced motion, file uploads for payment proof & visitor photo, live shared ocular slots, Venue Only skip-packages flow, and inline editing across all 4 flows) plus cross-chat handoffs (`Design Checker` `01a1e7c9-e34b-7a63-9beb-e82e9a11736e`, `Client panel developer` `01a1e86c-a06e-7563-ba02-c4eef00d1662`, `receptionist chatbot` `01a1e870-2dee-7d41-a2bf-e588153feaff`) remain pending.

## 28 November 2026 — Confirmation Email Lower Section Rebuild & Zion Map Button Deduplication

User task: Rebuild the highlighted lower section of Zion's formal confirmation email (`Send Formal Confirmation Email` in n8n workflow `Zion Concierge` `ZSex36PYbSceaZIt`) so there are zero duplicate Google Maps buttons (previously rendered both a dark espresso `Open Pinpoint Map on Google Maps` CTA above `Next Steps & Quick Reminder` and a second gold `View Pinpoint Map on Google Maps →` button inside the `Pinpoint Location & Directions Map` card).

Affected files & workflow:

- Live n8n workflow `Zion Concierge` (`ZSex36PYbSceaZIt`, published `activeVersionId`: `cef4ac4e-247f-4cf7-a540-f584e8f1b38b`) & local mirror `services/orchestration/workflows/receptionist-chatbot.v1.json`: removed the redundant floating `Open Pinpoint Map on Google Maps` CTA button above `Next Steps & Quick Reminder`; rebuilt the `Next Steps & Quick Reminder` card (subtle bordered cream card with gold left accent bar, integrating the single `Proceed to Official Booking Form →` CTA cleanly at the bottom for `inquiry` mode only) and the `Pinpoint Location & Directions Map` card (structured divider above Landmark Guide & Ocular Visit Hours, plus strictly **one** dedicated `Open Pinpoint Map on Google Maps →` CTA button — espresso `#2B211B` / `#FFFBE9` on `booking` and `ocular_visit`, warm gold `#FBC46B` / `#2B211B` on `inquiry` for clear visual hierarchy); removed redundant `"all Zion settings (...) are automatically included"` intro boilerplate, the `Included Settings` table row in `ocular_visit`, and the repeated street address under the Coordination Team sign-off.
- `services/orchestration/unified-confirmation-email.test.ts`: added an automated rendering test that evaluates the exact `Send Formal Confirmation Email` n8n expression across `booking`, `ocular_visit`, and `inquiry` payloads and asserts strictly 1 Google Maps button per email, 0 duplicate links, inline `cid:zion_logo` branding intact, and zero prohibited/redundant phrases.

Verification actually executed:

- n8n MCP `validate_node_config` (`valid: true`), `update_workflow` (`appliedOperations: 1`, `validationWarnings: []`), `get_workflow_details` (`nodeCount: 24`, `connectionKeys: 20`, `nodeGroups: 1`, SMTP credential `p4nuwpKBTICLIVA3` & inline `zion_logo` attachment intact, 1:1 HTML match with local JSON), and `publish_workflow` (`activeVersionId: cef4ac4e-247f-4cf7-a540-f584e8f1b38b`).
- Local checks: Prettier formatting, `npm run format:check`, `npm run check:design`, `npm run check:client-boundary`, `npm run typecheck`, `npm run lint`, and `node --conditions=react-server --import tsx --test services/orchestration/unified-confirmation-email.test.ts` (2/2 passed).

Review limits:

- No live SMTP delivery was triggered to an external inbox during verification (to avoid unintended external email/Google Sheets side effects); visual rendering inside Gmail/Outlook desktop & mobile clients after the next real test submission plus cross-chat handoffs (`Design Checker` `01a1e7c9-e34b-7a63-9beb-e82e9a11736e`, `Client panel developer` `01a1e86c-a06e-7563-ba02-c4eef00d1662`, `receptionist chatbot` `01a1e870-2dee-7d41-a2bf-e588153feaff`) remain pending.

## 28 November 2026 — Seamless Infinite Group Carousel & Control Bar Removal on `/testimonies`

User task: Remove the bottom group indicator/pause bar (`Group X of Y`, pagination dots, `Pause` button) on `/testimonies` and replace the hard-remount group swap with a seamless, clean transition between 3-entry testimony groups.

Affected files:

- `app/testimonies/_components/TestimoniesClient.tsx`: removed the bottom `Group X of Y` + dot tablist + `Pause` control bar; replaced the key-remounted `fadeInUp` swap with a GPU-accelerated seamless circular horizontal track (`[lastClone, ...groups, firstClone]`, `translate3d`, `duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]`, gentle opacity easing on transitioning slides, silent edge wrap on `transitionend` so wrapping from the last group back to Group 1 glides forward with zero rewind jump or image reload flicker); made `TestimonyCard` full-height (`flex h-full flex-col` with `mt-auto` footer alignment and `items-stretch` grid rows) so cards align evenly; preserved `inert` & `aria-hidden` on off-screen slides, hover/focus auto-pause, `prefers-reduced-motion` instant switching, and Previous/Next arrow navigation.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks), `npm run check:client-boundary` (907 files), `npm run typecheck` (0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), and `node --conditions=react-server --import tsx --test lib/testimony-edit-security.test.ts` (3/3 passed).

Review limits:

- Per explicit user request, the visible `Pause` button bar was removed; auto-switching still pauses automatically on pointer hover, keyboard focus inside the carousel, open dialogs, and `prefers-reduced-motion: reduce`, with Previous/Next arrow buttons available for manual navigation (WCAG 2.2 AA 2.2.2 note: no standalone visible pause button remains while hover/focus/reduced-motion controls are active).
- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA on `/testimonies` (desktop, 320px mobile, 200% zoom, keyboard navigation across active slides, reduced motion, and seamless wrap loop) plus cross-chat handoffs (`Design Checker` `01a1e7c9-e34b-7a63-9beb-e82e9a11736e`, `Client panel developer` `01a1e86c-a06e-7563-ba02-c4eef00d1662`) remain pending.

## 28 November 2026 — Zeni Concierge Alignment: Minimalist Reminders & Helper Copy, Ocular Visit & Inquiry Parity, Optional Visitor Photo & In-Place Inline Editing

User task: Apply the minimalist reminders and helper-text standard across Zeni (removing verbose rule explanations, prompt-echoing text, and duplicated status blocks) and mirror all recent Ocular Visit and Event Inquiry updates inside Zeni.

Affected files:

- `app/api/client/ocular-photo/route.ts`, `lib/chatbot/types.ts`, `lib/chatbot/request.ts`, `lib/chatbot/conversation.ts`, `services/orchestration/receptionist-turn.adapter.ts`, `services/chatbot/direct-booking.ts`, `services/chatbot/receptionist.ts`: added same-origin, rate-limited optional visitor photo upload endpoint (`POST /api/client/ocular-photo`) backed by `storeVisitorIdentificationPhoto` (PNG/JPG/WebP magic-byte verified, <= 5 MB); added optional `facebookAccount` and validated safe `visitorPhotoUrl` / `visitorPhotoFileName` support across Zeni Ocular Visits and Inquiries (forwarded to DB logs and Zeni confirmation emails); added `update_inquiry_inline` and in-place ocular visit update support (`existingReference` with same-slot preservation) plus Step 5 direct-booking inline overrides so editing details inside Zeni never forces restarting from Step 1.
- `lib/chatbot/direct-booking-flow.ts`, `lib/chatbot/inquiry-flow.ts`, `lib/chatbot/visual-cards.ts`: defaulted Zeni Ocular Visit `initialDate` automatically to today's current Manila date (`today.iso`, freely editable); rewrote verbose step intros, error alerts, guide copy, and confirmation messages into concise minimalist public wording; attached Zion's dedicated `Open Zion Map` pinpoint link (`BRAND.maps.directionsUrl`) across all three Zeni summaries (Booking Confirmation, Ocular Visit Pass, Inquiry Summary); updated `facility_showcase` subtitle to match the three physical settings.
- `components/chatbot/ChatBookingAndVisitWidgets.tsx`, `components/chatbot/ChatInquiryWidgets.tsx`, `components/chatbot/ChatCalendarWidget.tsx`, `components/chatbot/ChatMessage.tsx`, `components/chatbot/Chatbot.module.css`: removed the `Visit Timing` (`Today (Same Day)` / `Another Day`) toggle cards, verbose 2-client capacity labels, hidden-slot footer note, `Included Tour` (`All Zion Settings`) summary row, redundant package comparison footer hint, and `'Exclusive one-event-per-day schedule'` label; defaulted Ocular Visit calendar selection to today's date; styled live shared viewing slots cleanly with token-based amber badges (`Shared (30m)`); added optional Facebook Account and optional Visitor Photo uploader with live thumbnail preview; added in-place inline `Edit` / `Save Changes` controls right inside `ChatInquirySummaryWidget`, `ChatSiteVisitSummaryWidget`, and `ChatDirectBookingFormWidget`; deduplicated all three summary status blocks into a single crisp line paired with a compact 2-step Next Steps recap.
- `lib/chatbot/conversation.test.ts`: added unit tests verifying auto-today Ocular Visit default date, optional Facebook + safe Visitor Photo URL validation (including XSS URL rejection), and Zion pinpoint map link presence on inquiry summaries.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero literal colors or undersized text), `npm run check:client-boundary` (907 files), `npm run typecheck` (0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), `lib/ocular-visit-slots.test.ts` + `lib/testimony-edit-security.test.ts` + `app/booking/_components/booking-alternate-flows.test.ts` + `services/orchestration/unified-confirmation-email.test.ts` + `config/payment-channels.test.ts` + `app/booking/_components/packageRecommendations.test.ts` + `lib/chatbot/visual-cards.test.ts` (31/31 passed), `npm run test:chatbot` (68/68 passed), and `npm run test:admin` (15/15 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA inside Zeni (desktop, 320px mobile, 200% zoom, keyboard focus, reduced motion, optional visitor photo upload, live shared ocular slot indicators, and in-place inline editing across Ocular Visit, Inquiry, and Direct Booking cards) plus cross-chat handoffs (`Design Checker` `01a1e7c9-e34b-7a63-9beb-e82e9a11736e`, `Client panel developer` `01a1e86c-a06e-7563-ba02-c4eef00d1662`, `receptionist chatbot` `01a1e870-2dee-7d41-a2bf-e588153feaff`) remain pending.

## 28 November 2026 — Restored Standalone `Venue Only` Rental Option on `/facilities` & Rebuilt `/testimonies` with Visible Edit Access and Strict 3-Entry Auto-Switching Groups

User task: Restore `Venue Only` on `/facilities` in a visually distinct standalone section without calling it `Setting 04` (positioning it clearly as a flexible booking/rental option rather than a physical setting); rebuild `/testimonies` so the Edit button is unmistakably visible on testimony cards (while maintaining strong anti-spam/anti-abuse ownership protection), and enforce strictly 3 testimony entries per group before automatically switching to the next group.

Affected files:

- `config/public-facilities.ts`, `components/client/FacilitiesShowcase.tsx`, `app/facilities/page.tsx`: kept `publicFacilities` strictly at the 3 physical settings (`Setting 01 · Selah Hall`, `Setting 02 · Garden Hall`, `Setting 03 · The Pool & Scenic Grounds`); added `publicVenueOnlyOption` and rendered a distinct standalone **Flexible Booking Option — Venue Only** spotlight section directly below the 3 settings (with zero `Setting 04` or `04` numbering, framed estate imagery, Non-Peak `₱99,000` / Peak `₱115,000` rate cards, 4 inclusion chips, and direct `Book Venue Only` + `Ask about Venue Only` actions).
- `lib/testimony-edit-security.ts`, `lib/testimony-service.ts`, `app/api/client/testimonies/route.ts`, `app/api/client/testimonies/[id]/route.ts`, `lib/testimony-edit-security.test.ts`: fixed the `zion_testimony_edits` cookie `Secure` flag to check the actual HTTPS request protocol (preventing localhost HTTP cookie drops under production builds); added cryptographically random single-display private Edit Codes (`XXX-XXX`, HMAC-SHA256 hashed in `AuditLog`) plus brute-force rate-limited `POST /api/client/testimonies/[id]` ownership verification (max 5 failed attempts per 15 min per IP) alongside all existing edit guardrails (24-hour window, max 3 edits, 2-min cooldown, 6 edits/hr IP limit, honeypot, no-op check, full safety re-scan).
- `app/testimonies/_components/TestimoniesClient.tsx`: made a clean `Edit` button clearly visible on every testimony card (direct 1-click edit for cookie-verified authors, private Edit Code verification dialog for cross-device/unverified clicks, and explicit lock pills during cooldown/limit/expired states); surfaced the newly issued Edit Code with Copy + `Edit Now` controls in the post-submission confirmation banner; replaced full-list 1-item shifting with strict **3 entries per group** (`TESTIMONIES_PER_GROUP = 3`) auto-switching every 6 seconds with interactive group dots, `Group X of Y` indicator, Previous/Next buttons, WCAG 2.2 AA `Pause`/`Resume` toggle, hover/focus pause, and `prefers-reduced-motion` support.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero literal colors or undersized text), `npm run check:client-boundary` (906 files), `npm run typecheck` (0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), `lib/ocular-visit-slots.test.ts` + `lib/testimony-edit-security.test.ts` + `app/booking/_components/booking-alternate-flows.test.ts` + `services/orchestration/unified-confirmation-email.test.ts` + `config/payment-channels.test.ts` + `app/booking/_components/packageRecommendations.test.ts` + `lib/chatbot/visual-cards.test.ts` (31/31 passed), `npm run test:chatbot` (67/67 passed), and `npm run test:admin` (15/15 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA on `/facilities` and `/testimonies` (desktop, 320px mobile, 200% zoom, keyboard focus, reduced motion, 3-entry group switching, and owner/edit-code editing flows) plus cross-chat handoffs (`Design Checker` `01a1e7c9-e34b-7a63-9beb-e82e9a11736e`, `Client panel developer` `01a1e86c-a06e-7563-ba02-c4eef00d1662`) remain pending.

## 28 November 2026 — Facilities Pill Bar Removal, Minimalist Book Now Copy, Auto-Today Ocular Visit Calendar & Clutter Cleanup

User task: Remove all highlighted UI clutter elements across `/facilities` and `/booking` (the `Setting 01–03` quick-jump pill bar on `/facilities`, the Ocular Visit time-slot rules/hours pill/legend bar, the `Change` / `Pick Date` pill on `ZionDatePicker`, the `Active` pill on sidebar mode buttons, `—one exclusive event per day.`, the `Visit Today` / `Pick Another Day` two-card toggle, the `Exclusive · 1 Event/Day` badge, and the 4-dot legend bar above Step 3's calendar); rebuild Ocular Visit Step 1 so the calendar automatically defaults to today's current date and stays freely editable; and apply a strict minimalist public copy standard across Event Booking, Ocular Visit, and Inquiries with zero prompt-echoing or unnecessary reminders.

Affected files:

- `components/client/FacilitiesShowcase.tsx`: removed the top `Setting 01–03` quick-jump `<nav>` pill bar while preserving each setting card's `Setting 01–03` eyebrow badge.
- `components/client/ZionDatePicker.tsx`: removed the right-side `Change` / `Pick Date` pill badge while preserving the crisp white high-contrast trigger (`border-2`, warm calendar badge, shadow, and clean chevron).
- `app/booking/_components/BookingJourneyClient.tsx`: defaulted `createInitialOcularFormState` to `manila.todayIso` (current Manila date, editable via the calendar); removed the `Active` pill badges, the `"Switch seamlessly—any contact details you entered stay filled in."` note, the `Exclusive · 1 Event/Day` badge, the Step 3 4-dot legend strip, and `"—one exclusive event per day."`; replaced verbose Live Overview, header, and mode-switcher descriptions with concise minimalist copy (`"Complete your booking details to reserve your date."`, `"Choose your preferred date and time to schedule your visit."`, `"Share your event details to request a quote."`, `"Request an event quote"`).
- `app/booking/_components/BookingAlternateFlows.tsx`: removed the `Visit Today` / `Pick Another Day` toggle cards in Ocular Visit Step 1 so the calendar immediately opens pre-set to today's date (editable anytime); removed the verbose 2-client rules blurb, viewing-hours pill, slot legend bar, and full-slot footer text while preserving the live shared-slot indicator (`Shared · 30 min`) and automatic hiding of full slots; rewrote all Ocular Visit, Visitor Photo, Contact Field, and Event Inquiry step subtitles into crisp, natural, minimalist copy with zero internal/prompt-echoing references.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero literal colors or undersized text), `npm run check:client-boundary` (906 files), `npm run typecheck` (0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), `lib/ocular-visit-slots.test.ts` + `lib/testimony-edit-security.test.ts` + `app/booking/_components/booking-alternate-flows.test.ts` + `services/orchestration/unified-confirmation-email.test.ts` + `config/payment-channels.test.ts` + `app/booking/_components/packageRecommendations.test.ts` + `lib/chatbot/visual-cards.test.ts` (30/30 passed), `npm run test:chatbot` (67/67 passed), and `npm run test:admin` (15/15 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA across `/facilities` and `/booking` (desktop, 320px mobile, 200% zoom, keyboard focus, reduced motion) plus cross-chat handoffs (`Design Checker` `01a1e7c9-e34b-7a63-9beb-e82e9a11736e`, `Client panel developer` `01a1e86c-a06e-7563-ba02-c4eef00d1662`) remain pending.

## 28 November 2026 — High-Visibility Step 3 Calendar Picker, Ocular Visit Copy Cleanup, In-Place Review Editing Across All Book Now Flows, and Zero-Duplication Summary Audit

User task: Rebuild Step 3's Target Celebration Date calendar section on `/booking` so the picker no longer blends into the cream card surface; remove the top `FULL-ESTATE GUIDED TOUR INCLUDED AUTOMATICALLY` callout banner and `"all Zion settings are automatically included."` boilerplate from Ocular Visit; ensure every Edit action across Event Booking, Ocular Visit, and Event Inquiries edits directly in place inside the review card (mirroring Event Booking Step 5 rather than jumping back to Step 1); and eliminate all redundant wording, duplicate status strips, repeated reference pills, and repeated venue/contact lines across all three summary views.

Affected files:

- `components/client/ZionDatePicker.tsx`, `app/booking/_components/BookingJourneyClient.tsx`: upgraded `ZionDatePicker` trigger button to a crisp `--palette-white` surface with `border-2 border-[var(--palette-gold)]/60`, warm rounded calendar icon badge, legible placeholder/selected date typography, a clear right-side `Pick Date` / `Change` pill + chevron, and a high-contrast popover container; wrapped Event Booking Step 3's Target Celebration Date inside a framed elevated container with live status pill (`Exclusive · 1 Event/Day` / `Date Available` / `High Demand` / `Booked` / `Unavailable`) and an explicit 4-dot availability key directly above the picker; updated Step 5 validation so clicking Next automatically opens any incomplete inline review section right on Step 5.
- `app/booking/_components/BookingAlternateFlows.tsx`, `app/booking/_components/BookingJourneyClient.tsx`, `components/chatbot/ChatBookingAndVisitWidgets.tsx`: removed the top `FULL-ESTATE GUIDED TOUR INCLUDED AUTOMATICALLY` banner from Ocular Visit Step 1 and removed `"all Zion settings are automatically included."` / `"All Zion spaces are included automatically."` copy from Ocular Visit Step 1, Step 3 review, summary, Live Overview sidebar, and Zeni's ocular visit form; replaced jump-back `onEditStep` links with direct in-place `Edit` / `Save Changes` inline editing cards matching Event Booking Step 5 across both Ocular Visit Step 3 (`Step 1 · Ocular Visit Schedule` with live slot capacity & `Step 2 · Visitor Details` with inline photo uploader & notes) and Event Inquiries Step 5 (`Step 1 · Contact Information`, `Step 2 · Event Type`, `Step 3 · Preferred Package`, `Step 4 · Guest Count`).
- `app/booking/_components/BookingZionMapAndRecap.tsx`, `app/booking/_components/OfficialBookingReceipt.tsx`, `app/booking/_components/printOfficialReceipt.ts`, `app/booking/_components/BookingAlternateFlows.tsx`: audited and deduplicated all three summaries (Event Booking receipt + PDF print, Ocular Visit confirmation pass, Event Inquiry summary) — kept a single Zeni email/delivery status strip (showing `inquiryFeedback` on `OfficialBookingReceipt` strictly for error alerts), removed duplicate reference pills from the Recap header, removed duplicate fine-print verification paragraphs, kept contact email/phone once in each Masthead and full pinpoint address once in the Pinpoint Map card, and tightened all 3-step Next Steps recaps so zero details are restated twice.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero literal colors or undersized text), `npm run check:client-boundary` (906 files), `npm run typecheck` (0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), `lib/ocular-visit-slots.test.ts` + `lib/testimony-edit-security.test.ts` + `app/booking/_components/booking-alternate-flows.test.ts` + `services/orchestration/unified-confirmation-email.test.ts` + `config/payment-channels.test.ts` + `app/booking/_components/packageRecommendations.test.ts` + `lib/chatbot/visual-cards.test.ts` (30/30 passed), `npm run test:chatbot` (67/67 passed), and `npm run test:admin` (15/15 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA on `/booking` across desktop, 320px mobile, 200% zoom, keyboard focus, reduced motion, and all 3 summary screens plus cross-chat handoffs (`Design Checker` `01a1e7c9-e34b-7a63-9beb-e82e9a11736e`, `Client panel developer` `01a1e86c-a06e-7563-ba02-c4eef00d1662`, `receptionist chatbot` `01a1e870-2dee-7d41-a2bf-e588153feaff`) remain pending.

## 28 November 2026 — Shared Ocular Visit Hourly Slot Capacity (2 Clients/Hr · 30 Min Each), New Payment QR Codes & Rebuilt QR Buttons, Screenshot Copy Cleanup, Removal of Facilities Setting 04, and Anti-Abuse Testimony Editing

User task: Rebuild Ocular Visit time selection using Contact Us viewing hours with strict hourly choices, live shared-slot indicators when another client booked that hour (max 2 clients sharing 1 hour at 30 minutes each), and automatic hiding/rejection once 2/2 clients fill a slot; replace the BDO, BPI, and GCash QR assets with the 3 newly provided clean QR images and rebuild the `Zoom QR` & `Save QR` controls into sleek single-line buttons; remove the `"Required"` badge and `"Verified by Zion Admin Automation"` wording from the payment confirmation screenshot section; remove Setting 04 (`Venue Only`) from the Facilities showcase; and add client entry editing on `/testimonies` with strong anti-spam and anti-abuse protections.

Affected files:

- `lib/ocular-visit-schedule.ts`, `lib/ocular-visit-slots.ts`, `app/api/client/ocular-slots/route.ts`, `lib/chatbot/direct-booking-flow.ts`, `lib/inquiry-service.ts`, `services/chatbot/direct-booking.ts`, `services/chatbot/receptionist.ts`, `app/booking/_components/BookingAlternateFlows.tsx`, `app/booking/_components/BookingJourneyClient.tsx`, `components/chatbot/ChatBookingAndVisitWidgets.tsx`: aligned hourly choices strictly to Contact Us hours (`Tue–Sat 10:00 AM–5:00 PM`, `Sun 2:00 PM–5:00 PM`, closed Mondays); created live PostgreSQL-backed slot capacity endpoint `/api/client/ocular-slots` enforcing max 2 clients per 1-hour slot (30 mins each when shared); displayed live amber shared-slot indicators (`1 client scheduled · 30 min shared`) and automatically hid & server-blocked full `2/2` slots across both `/booking` and Zeni chat.
- `public/images/payment/bdo-qr.png`, `public/images/payment/bpi-qr.png`, `public/images/payment/gcash-qr.png`, `config/payment-channels.ts`, `app/booking/_components/BookingPostReviewFlow.tsx`, `app/booking/_components/OfficialBookingReceipt.tsx`, `app/booking/_components/printOfficialReceipt.ts`: replaced all three QR images with the new crisp white-background QR PNGs and updated natural image dimensions; rebuilt `Zoom QR` and `Save QR` controls (plus QR lightbox controls) into full-width equal-column `rounded-xl min-h-11 whitespace-nowrap` buttons eliminating two-line wrapping; removed the `"Required"` pill, asterisk, and `"Verified by Zion Admin Automation"` badge/wording while keeping screenshot validation functionally enforced.
- `components/client/FacilitiesShowcase.tsx`, `lib/chatbot/visual-cards.ts`, `lib/chatbot/visual-cards.test.ts`: removed Setting 04 (`Venue Only` / `Exclusive Rental`) from `/facilities` and Zeni's `facility_showcase`, keeping the three physical settings (`Setting 01 · Selah Hall`, `Setting 02 · Garden Hall`, `Setting 03 · The Pool & Scenic Grounds`).
- `lib/testimony-types.ts`, `lib/testimony-edit-security.ts`, `lib/testimony-service.ts`, `app/api/client/testimonies/route.ts`, `app/api/client/testimonies/[id]/route.ts`, `app/testimonies/_components/TestimoniesClient.tsx`: implemented client testimony editing backed by HMAC-SHA256 signed `HttpOnly; SameSite=Lax` ownership cookies and full anti-spam/anti-abuse guardrails — strict creator ownership verification, 24-hour edit window, maximum 3 edits per entry, 2-minute cooldown between edits, 6-edits/hour IP rate limit, anti-bot honeypot field, no-op edit rejection, full profanity/URL/image safety re-scan (auto-flagging bait-and-switch spam edits), audit trail logging, and public `Edited` transparency badge.
- `lib/ocular-visit-slots.test.ts`, `lib/testimony-edit-security.test.ts`: added unit tests covering shared ocular visit slot rules, 2/2 auto-hiding, HMAC cookie ownership verification, tamper/expiry rejection, and all testimony anti-spam guardrails.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero literal colors or undersized text), `npm run check:client-boundary` (905 files), `npm run typecheck` (0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), `lib/ocular-visit-slots.test.ts` + `lib/testimony-edit-security.test.ts` + `app/booking/_components/booking-alternate-flows.test.ts` + `services/orchestration/unified-confirmation-email.test.ts` + `config/payment-channels.test.ts` + `app/booking/_components/packageRecommendations.test.ts` + `lib/chatbot/visual-cards.test.ts` (30/30 passed), `npm run test:chatbot` (67/67 passed), and `npm run test:admin` (15/15 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA across `/booking`, `/facilities`, `/testimonies`, and Zeni (desktop, 320px mobile, 200% zoom, keyboard focus, reduced motion, concurrent ocular slot sharing, and testimony editing cookie lifecycle) plus cross-chat handoffs (`Design Checker` `01a1e7c9-e34b-7a63-9beb-e82e9a11736e`, `Client panel developer` `01a1e86c-a06e-7563-ba02-c4eef00d1662`, `receptionist chatbot` `01a1e870-2dee-7d41-a2bf-e588153feaff`) remain pending.

## 28 November 2026 — Book Now Dedicated Ocular Visit & Inquiries Modes, Visitor ID Photo Upload, Automatic Zeni Branded Emails, Pinpoint Map & Next Steps Recap

User task: Add dedicated **Ocular Visit** and **Inquiries** buttons directly below the **Live Overview** sidebar on the Client Panel `/booking` ("Book Now") page that seamlessly switch within the exact same editorial Book Now shell and liquid-wave stepper (`JourneyMountainMap`), each with its own dedicated steps (Ocular Visit mirroring Zeni's schedule/contact fields + a new optional **Visitor Identification Photo** uploader; Inquiries mirroring Zeni's exact 5-step guided flow); ensure Zeni automatically sends the exact branded email summary at the end of **Event Booking**, **Ocular Visit**, and **Event Inquiry**; and include a dedicated **Zion Events Place Pinpoint Map** plus a concise **Next Steps & Reminder Recap** in both all summary views and all confirmation emails.

Affected files & workflow:

- `app/booking/_components/bookingFormHelpers.ts`, `app/booking/_components/JourneyMountainMap.tsx`, `app/booking/_components/BookingZionMapAndRecap.tsx`, `app/booking/_components/BookingAlternateFlows.tsx`, `app/booking/_components/BookingJourneyClient.tsx`: extracted shared contact/phone/ocular date & visitor photo validators; extended `JourneyMountainMap` to support 3-step Ocular Visit and 5-step Inquiry tracks cleanly alongside Event Booking; added the **Ocular Visit** and **Inquiries** quick-switch buttons directly below **Live Overview** (carrying entered contact details seamlessly across modes); built the 3-step **Ocular Visit** journey (Visit Date & Time with Manila Monday/6 PM cutoff rules, All Zion Settings included automatically, Visitor Info + optional PNG/JPG/WebP <= 5 MB identification photo upload with live preview, and editorial Ocular Visit Pass summary) and Zeni's 5-step **Event Inquiries** journey (Contact Info, Event Type, Preferred Package, Guest Count with live estimate, Target Date & Review, plus one-click `Proceed to Book This Event`); built shared `BookingZionMapAndRecap` embedding `BRAND.maps.embedUrl` interactive pinpoint map, `Open Pinpoint Map` Google Maps CTA (`BRAND.maps.directionsUrl`), and concise 3-step Next Steps & Reminder recaps; wired automatic booking submission + Zeni email dispatch upon completing `DownpaymentView`.
- `app/booking/_components/OfficialBookingReceipt.tsx`, `app/booking/_components/printOfficialReceipt.ts`: embedded `BookingZionMapAndRecap` (Next Steps recap, Zeni auto-email status strip, and dedicated Zion pinpoint map) inside the Official Booking Receipt and added the Next Steps & Zion Pinpoint Map section to the printable PDF receipt.
- `lib/payment-proof-storage.ts`, `lib/inquiry-service.ts`, `app/api/client/inquiries/route.ts`, `services/orchestration/receptionist-turn.adapter.ts`, `services/chatbot/pending-inquiry-queue.ts`, `services/chatbot/receptionist.ts`: generalized image storage (`storeVisitorIdentificationPhoto`) with PNG/JPG/WebP magic-byte verification, SHA-256 hashing, and `MediaAsset` persistence; built `buildUnifiedConfirmationEmailPayload` & `dispatchZeniConfirmationEmail` (with automatic 7-day PostgreSQL outbox fallback when automation is offline) and wired automatic Zeni confirmation emails across `booking_downpayment`, `booking_ocular_visit`, `booking_inquiry`, plus in-chat Zeni direct booking and standalone ocular visit submissions.
- Live n8n workflow `Zion Concierge` (`ZSex36PYbSceaZIt`) & `services/orchestration/workflows/receptionist-chatbot.v1.json`: upgraded `Save Complete Inquiry to Google Sheets` (dynamic `Source`, `Status`, and `Guest Count` handling for ocular visits) and `Send Formal Confirmation Email` (preserving the exact dark espresso + inline circular `cid:zion_logo` + ivory summary table layout while dynamically formatting Event Bookings, Ocular Visits, and Event Inquiries with the **Next Steps & Quick Reminder** callout and **Zion Pinpoint Location & Directions Map** card).
- `app/booking/_components/booking-alternate-flows.test.ts`, `services/orchestration/unified-confirmation-email.test.ts`: added unit tests verifying Ocular Visit Monday/6 PM Manila rules, Sunday slots, optional visitor photo format/size validation, contact validators, and unified n8n confirmation email payload compliance across all three modes.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero literal colors or undersized text), `npm run check:client-boundary` (898 files), `npm run typecheck` (0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), `booking-alternate-flows.test.ts` + `unified-confirmation-email.test.ts` + `payment-channels.test.ts` + `packageRecommendations.test.ts` (19/19 passed), `npm run test:chatbot` (67/67 passed), `npm run test:admin` (15/15 passed), and live n8n `Zion Concierge` (`ZSex36PYbSceaZIt`) `update_workflow` + `get_workflow_details` (24 nodes, 20/20 connection keys, 0 warnings) + `publish_workflow` (`activeVersionId: 5caa9672-00e9-4b20-af39-3022ab831256`).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA on `/booking` (desktop, 320px mobile, 200% zoom, keyboard focus, reduced motion, visitor photo upload, and print preview) plus cross-chat handoffs (`Design Checker` `01a1e7c9-e34b-7a63-9beb-e82e9a11736e`, `Client panel developer` `01a1e86c-a06e-7563-ba02-c4eef00d1662`, `receptionist chatbot` `01a1e870-2dee-7d41-a2bf-e588153feaff`) remain pending.

## 28 November 2026 — Facilities Rebuild (`Setting 01–04`), `Pavilion Garden` → `Garden Hall`, and `Site Visit` → `Ocular Visit` Terminology Standard

User task: Replace all user-facing occurrences of "site visit" with **Ocular Visit**, rename **Pavilion Garden** to **Garden Hall** across public pages, configs, chatbot, and n8n confirmation flows, and rebuild the Facilities showcase by removing the `Venue 01 / 02 / 03 / 04` eyebrow labels and replacing them with refined `Setting 01`, `Setting 02`, `Setting 03`, and `Setting 04` labels plus interactive quick-jump setting navigation.

Affected files & workflow:

- `config/public-facilities.ts`, `components/client/FacilitiesShowcase.tsx`, `components/client/SpacesSection.tsx`, `config/public-page-heroes.ts`: renamed `Pavilion Garden` to **Garden Hall** (preserving legacy CMS slugs in `sourceSlugs` for uninterrupted published media binding); replaced `Venue 01`–`Venue 04` labels and `"indoor/outdoor venue"` copy with **`Setting 01`–`Setting 04`** pill eyebrows (`Setting 01 · Selah Hall`, `Setting 02 · Garden Hall`, `Setting 03 · Pool & Grounds`, `Setting 04 · Exclusive Rental`), added an accessible `min-h-11` Setting Quick-Jump `<nav>` bar with smooth section anchors (`#setting-01`..`#setting-03`, `#venue-only`) and `:focus-visible` outlines, and updated the hero and bottom CTA to **`Arrange an ocular visit`** / **`Plan an Ocular Visit`**.
- `app/faq/_components/FAQClient.tsx`, `config/chatbot.ts`, `components/chatbot/Chatbot.tsx`, `components/chatbot/ChatVisualWidgets.tsx`, `components/chatbot/ChatBookingAndVisitWidgets.tsx`, `components/chatbot/ChatCalendarWidget.tsx`, `components/chatbot/ChatInquiryWidgets.tsx`: updated all user-facing chatbot buttons, suggestions, headings, aria-labels, summary cards, and facility cards to **`Ocular Visit`**, **`Garden Hall`**, and **`Setting {number}`** while preserving natural-language recognition for legacy phrases (`"site visit"`, `"pavilion garden"`).
- `lib/chatbot/concierge-enhancements.ts`, `lib/chatbot/direct-booking-flow.ts`, `lib/chatbot/fallback-brain.ts`, `lib/chatbot/inquiry-flow.ts`, `lib/chatbot/receptionist.ts`, `lib/chatbot/slots.ts`, `lib/chatbot/visual-cards.ts`, `services/chatbot/booking-results.ts`, `services/chatbot/direct-booking.ts`, `services/chatbot/pending-inquiry-queue.ts`, `services/chatbot/receptionist.ts`, `services/orchestration/receptionist-calendar.ts`, `services/orchestration/receptionist-turn.adapter.ts`: standardized all conversational responses, error messages, database log notes, notifications, and n8n webhook notes to **Ocular Visit** and **Garden Hall** while mapping both `'Garden Hall'` and `'Pavilion Garden'` cleanly in calendar availability checks.
- Live n8n workflow `Zion Concierge` (`ZSex36PYbSceaZIt`) & `services/orchestration/workflows/receptionist-chatbot.v1.json`: updated `Zion Concierge Agent` system prompt and `Send Formal Confirmation Email` HTML template to use **Ocular Visit** and **Garden Hall** consistently.
- `lib/chatbot/conversation.test.ts`, `lib/chatbot/integration.test.ts`, `lib/chatbot/visual-cards.test.ts`: updated assertions to verify **Ocular Visit** and **Garden Hall** outputs and reject legacy `"site visit"` / `"Pavilion Garden"` display regressions.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero literal colors or undersized text), `npm run check:client-boundary` (893 files), `npm run typecheck` (0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), `lib/chatbot/visual-cards.test.ts` + `config/payment-channels.test.ts` (11/11 passed), `npm run test:chatbot` (67/67 passed), `npm run test:admin` (15/15 passed), and live n8n `Zion Concierge` (`ZSex36PYbSceaZIt`) `update_workflow` + `get_workflow_details` (24 nodes, 20/20 connections, 0 warnings) + `publish_workflow` (`activeVersionId: a4c92137-d362-44d9-89c8-dc79a9e29dac`).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser visual QA on `/facilities`, `/`, `/faq`, `/contact`, and Zeni across desktop/320px/200% zoom/reduced motion plus cross-chat handoffs (`Design Checker` `01a1e7c9-e34b-7a63-9beb-e82e9a11736e`, `Client panel developer` `01a1e86c-a06e-7563-ba02-c4eef00d1662`, `receptionist chatbot` `01a1e870-2dee-7d41-a2bf-e588153feaff`) remain pending.

## 28 November 2026 — Client Panel Payment Rebuild: Official InstaPay QR Codes (GCash, BPI, BDO), Updated Official Accounts, and Mandatory Payment Proof Screenshot

User task: Rebuild the payment step inside the client panel (`/booking` Downpayment phase) by adding an interactive QR code payment option for applicable channels (**GCash**, **BPI**, **BDO**), updating BPI, BDO, and GCash account information to the verified official accounts (`FRANCIS SORIANO`), and requiring a payment confirmation screenshot (both client-side and server-side) as the primary verification source for Zion's admin automation.

Affected files & assets:

- `public/images/payment/bpi-qr.png`, `public/images/payment/bdo-qr.png`, `public/images/payment/gcash-qr.png`: added the three official Zion Events Place InstaPay QR code images.
- `config/payment-channels.ts`: created a centralized client-safe single source of truth for payment channels, official accounts (**BPI** `0325800348` Current Account, **BDO** `002500467011` Savings Account, **GCash** `09209681967`, all under `FRANCIS SORIANO`), QR code metadata, and mandatory payment screenshot validation rules (PNG/JPG/WebP, max 5 MB).
- `app/booking/_components/BookingPostReviewFlow.tsx`: rebuilt `DownpaymentView` with `QR` badges on applicable channels, an interactive **`Scan QR Code` / `Account Details`** segmented toggle, scannable official QR showcase with **`Zoom QR`** accessible dialog lightbox and **`Save QR`** download action, one-tap account number copy with `aria-live` status feedback, a full-width **Required Payment Confirmation Screenshot** drag-and-drop/browse uploader with live thumbnail + full-size preview, `Replace` / `Remove` actions, inline `role="alert"` validation errors, and a live Verification Checklist — strictly using `styles/tokens.css` variables, `>= 12px` typography, `min-h-11` (`44px`) touch targets, `:focus-visible` rings, 320px responsive layout, and `prefers-reduced-motion` support.
- `app/booking/_components/OfficialBookingReceipt.tsx`, `app/booking/_components/printOfficialReceipt.ts`, `app/booking/_components/BookingJourneyClient.tsx`: updated the official booking receipt (screen and print/PDF) to display payment mode (`InstaPay QR` / `Direct Transfer` / `On-Hand Cash`), official recipient account details, and the attached payment proof screenshot thumbnail; switched `/booking` final submission to `multipart/form-data` (`sourcePage: 'booking_downpayment'`) carrying structured payment fields and the actual `paymentProof` image `File` with clean `blob:` URL revocation.
- `lib/payment-proof-storage.ts`, `lib/inquiry-service.ts`, `app/api/client/inquiries/route.ts`: added server-side magic-byte validation (`PNG`/`JPEG`/`WebP`), SHA-256 checksum hashing, Supabase Storage upload with automatic gitignored local upload fallback (`/uploads/payment-proofs/...`), `MediaAsset` persistence, and structured `paymentVerification` metadata inside `Inquiry`, `AuditLog`, and `orchestrationPayload` for automated admin verification.
- `config/payment-channels.test.ts`: added automated unit tests covering official BPI/BDO/GCash account accuracy, on-disk QR asset presence, default mode selection, mandatory screenshot enforcement, and server magic-byte image signature verification.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero literal colors or undersized text), `npm run check:client-boundary` (893 files including all `/images/payment/*.png` assets), `npm run typecheck` (0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), `config/payment-channels.test.ts` + `app/booking/_components/packageRecommendations.test.ts` (13/13 passed), `npm run test:admin` (15/15 passed), and `npm run test:chatbot` (67/67 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser QA across desktop/320px/200% zoom/reduced motion and cross-chat handoffs (`Design Checker` `01a1e7c9-e34b-7a63-9beb-e82e9a11736e`, `Client panel developer` `01a1e86c-a06e-7563-ba02-c4eef00d1662`) remain pending.

## 28 November 2026 — Zena Admin Operations Assistant in Admin Panel header (before notification bell) and live Zion Admin n8n workflow

User task: Bring the `Zion Admin` automation to the same operational strength and reliability as `Zion Concierge`; add an AI assistant named **Zena** in the Admin Panel header placed directly before the notification bell; and empower Zena to oversee and operate the full post-booking lifecycle (bookings, cash payments, calendar scheduling/conflicts, and Event Service Agreements/contracts).

Affected files & workflow:

- `components/admin/AdminAccountControls.tsx`, `components/admin/AdminZenaAssistant.tsx`, `components/admin/AdminZenaAssistant.module.css`: added **Zena** directly before the Notification Bell in `.accountNav` using strictly approved `--admin-*` design tokens (light & dark theme parity, zero literal colors, `>= 12px` typography, `44px` touch target, `:focus-visible` outlines, 320px responsive icon collapse, `prefers-reduced-motion`); implemented a native `<dialog>` slide-over assistant with live operational pulse tiles (`Pending`, `Balances`, `Confirmed`, `Contracts`), interactive booking cards, inline audited confirmation forms (audit reasons, cash receipt recording, contract signature recording), 24-hour auto-resetting session history, and automatic SWR/router refresh after mutations.
- `lib/admin/zena-types.ts`, `lib/admin/zena-engine.ts`, `app/api/admin/zena/route.ts`: built the server-side Zena operations engine backed by live PostgreSQL queries (`AdminBooking`, `AdminCashPayment`, `AdminContract`, `AdminPolicy`, `AdminOutbox`, `Inquiry`) and strictly delegating every mutation through `adminMutate` (`requireAdmin`, `checkMutationOrigin`, optimistic revision locking, advisory venue locks, `AdminOutbox` queueing, and immutable `AuditLog` entries); included a full-capability local fallback brain with zero-hallucination guardrails whenever n8n/Gemini is offline.
- `services/orchestration/admin-zena.adapter.ts`, live n8n workflow `Zion Admin` (`g60SluKfahxk1bam`, published `activeVersionId: a608c03a-555f-4e29-b4ae-6775021ea2b0`), `services/orchestration/workflows/admin-zena.v1.json`: rebuilt `Zion Admin` with `POST` webhook (`27dd00ed-8170-417a-a7b8-a5db9f464d77`), 5-tier Gemini failover (`Zena Model Selector` + 5 Gemini chat models + `Has Backup Model Left?` / `Advance Backup Model`), real credentialed Google Sheets (`Clients database`), Google Calendar (`Check Zion Google Calendar`, `Check Philippine Holidays`, `Create an event in Google Calendar`), deterministic `Sync Bookings, Calendar & Email` pipeline (Google Sheets upsert, confirmed Google Calendar creation, inline-logo branded SMTP update email), shared error workflow `AjeY8y7J8stxzlav`, and `.env.local` `N8N_ADMIN_WEBHOOK_URL` wiring.
- `lib/admin/integration.test.ts`: added end-to-end PGlite tests covering Zena's error-payload rejection, degraded local fallback accuracy, zero-hallucination unknown-reference guard, and complete audited lifecycle execution (`VERIFY → APPROVE → CASH_RECEIPT → CONFIRM + n8n sync → CREATE_CONTRACT → ISSUE_CONTRACT → SIGN_CONTRACT`).

Verification actually executed:

- Live n8n `validate_node_config` (5/5 valid), `update_workflow` (`appliedOperations: 69` + node grouping `appliedOperations: 1`), `get_workflow_details` verification (25 nodes, 23/23 connection keys, 1 node group, `errorWorkflow: AjeY8y7J8stxzlav`), live manual execution `185` (Gemini invoked real `Check Zion Google Calendar` tool and returned clean operational briefing), and `publish_workflow` (`activeVersionId: a608c03a-555f-4e29-b4ae-6775021ea2b0`).
- `npm run format:check`, `npm run check:design` (49/49 contrast checks), `npm run check:client-boundary`, `npm run typecheck`, `npm run lint` (`eslint . --max-warnings=0`), `npm run test:admin`, `npm run test:chatbot`, and `lib/chatbot/visual-cards.test.ts`.

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser QA across desktop/320px/200% zoom/light & dark admin themes/reduced motion and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) / Admin panel developer (`01a1b015-4221-74e3-9436-578e8066c855`) cross-chat handoffs remain pending.

## 27 November 2026 — 24-hour fresh conversation reset, 7-day temporary DB inquiry queue with auto spreadsheet sync, zero-hallucination fallback hardening, and offline-capable Booking page prefill

User task: Automatically reset Zeni to a brand-new fresh conversation once a chat lasts 24 hours; verify and harden Zeni's fallback capabilities when n8n or all chat models are down; temporarily store inquiries in PostgreSQL for up to 1 week (7 days) during an outage and automatically sync to Google Sheets + email once n8n recovers; prevent fallback hallucinations or unrelated answers/questions; and carry primary client details from Zeni directly to `/booking` even when n8n is offline.

Affected files:

- `lib/chatbot/conversation.ts`, `lib/chatbot/types.ts`, `services/chatbot/state-store.ts`, `app/api/client/chatbot/route.ts`, `components/chatbot/Chatbot.tsx`: added `startedAt`, `CONVERSATION_LIFETIME_MS` (24 hours), `isConversationExpired(...)`, and `sessionReset` flag; hardened `findConversation` / `ensureConversation` / `POST` / `GET` so expired 24-hour sessions cleanly rotate to a fresh Turn 1 conversation without 409 conflicts; added automatic client-side 24-hour reset across hydration, widget open, `visibilitychange`/`focus`, scheduled timer, and pre-send checks.
- `services/chatbot/pending-inquiry-queue.ts`, `services/orchestration/receptionist-turn.adapter.ts`, `services/chatbot/receptionist.ts`, `lib/chatbot/inquiry-flow.ts`: upgraded fallback outage persistence so finalized inquiries are stored in PostgreSQL (`Inquiry` with `sourcePage: 'zeni_fallback_queue'`, `InquiryActivity`, `Notification`, and `EmailLog` replay job) for a full 7-day (`PENDING_INQUIRY_RETENTION_DAYS = 7`) progressive-backoff window instead of stopping after 15 minutes; automatically syncs to Google Sheets + client confirmation email on n8n recovery (`sourcePage: 'zeni_concierge_synced'` + `synced_to_spreadsheet` activity), expires unsynced jobs cleanly after 7 days (`RETENTION_WINDOW_EXPIRED_7D`), rejects raw n8n/model error JSON payloads in `normalizeRemoteReply`, and wraps n8n runners in safe `try/catch` degradation.
- `lib/chatbot/fallback-brain.ts`: tightened `scoreLocalFaqMatches` with expanded generic stopwords, whole-word/stem matching, and strict non-generic coverage thresholds; blocked unrelated catalog/facility dumps on specific unverified feature questions; restricted `lastKnowledgeQuestion` carryover to explicit short follow-ups; replaced generic intake questions on unverified queries with an honest, strictly-relevant verification & coordinator handoff.
- `lib/chatbot/booking-prefill.ts`, `components/chatbot/Chatbot.tsx`, `app/booking/_components/BookingJourneyClient.tsx`: created shared 24-hour-expiring client primary detail sync (`localStorage` + `zion:booking-prefill-updated` custom event) alongside `/api/client/chatbot` server session hydration and full URL query parsing (`fullName`, `email`, `phone`, `eventDate`, `eventType`, `packageTier`, `guestCount`, `ticket`), plus a token-styled prefill status banner with `Clear Prefill` action on `/booking` — operating identically even when n8n is completely offline.
- `lib/chatbot/conversation.test.ts`, `lib/chatbot/integration.test.ts`: added unit and PGlite integration tests covering 24-hour conversation expiry & seamless fresh reset on POST, 7-day PostgreSQL inquiry storage + auto spreadsheet/email recovery + 7-day expiration, zero-hallucination unverified queries in degraded mode, and offline-capable booking prefill extraction.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks), `npm run check:client-boundary` (880 files), `npm run typecheck` (0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), `npm run test:chatbot` (67/67 passed), and `lib/chatbot/visual-cards.test.ts` (7/7 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser QA across desktop/320px/200% zoom/reduced motion on `/booking` and Zeni, plus Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) / Client (`01a1e86c-a06e-7563-ba02-c4eef00d1662`) / Receptionist (`01a1e870-2dee-7d41-a2bf-e588153feaff`) cross-chat handoffs remain pending.

## 27 November 2026 — Automatic all-spaces site visit form, rebuilt modern interactive calendar container, and Zeni emotional intelligence (playful humor, empathy & sympathy)

User task: Remove the "Spaces to Tour" selector from the Site Visit form because all Zion spaces (Selah Hall, Pavilion Garden, and Pool Area) are automatically included in every visit; rebuild Zeni's embedded calendar container to be more modern, elegant, clean, interactive, user-friendly, responsive, and well-structured; and expand Zeni's personality and emotional thinking to playfully joke around with lighthearted clients while showing genuine empathy, sincere sympathy, and warm hospitality.

Affected files & workflow:

- `lib/chatbot/types.ts`, `lib/chatbot/direct-booking-flow.ts`, `components/chatbot/ChatBookingAndVisitWidgets.tsx`, `services/chatbot/direct-booking.ts`: removed the "Spaces to Tour" selector from `ChatSiteVisitFormWidget` and `site_visit_form` widget config; automatically assigned `DEFAULT_SITE_VISIT_TOUR_LABEL` (`All Zion Spaces (Selah Hall, Pavilion Garden & Pool Area)`) in `validateSiteVisitSubmission`; updated form subtitle (`"All Zion spaces are included automatically."`), summary badge (`Included Tour`), and PostgreSQL inquiry log notes (`Included Tour:`).
- `components/chatbot/ChatCalendarWidget.tsx`, `components/chatbot/Chatbot.module.css`: rebuilt the calendar container with an editorial `.calHeroBand` header (live month open-days counter pill `.calOpenPill` and 5-segment progress track during Step 4 Booking / Step 5 Inquiry), refined `.calToolbar` navigation bar, interactive `.calQuickRow` (`Next Open Date` smart jump + `Today` quick action), elevated `.calGridSurface` with tactile `.calDayTile` cells, compact horizontal `.calLegendStrip`, and upgraded `.calSelectionCard` with full weekday display, tone-coded status badge, and 2-column opposite `Book Date` | `Inquire Date` actions in browse mode—strictly using `styles/tokens.css` variables, `>= 12px` typography, `:focus-visible` outlines, 320px responsive layout, and `prefers-reduced-motion`.
- `lib/chatbot/intent.ts`, `lib/chatbot/format-reply.ts`, `lib/chatbot/fallback-brain.ts`, `services/orchestration/receptionist-turn.adapter.ts`, `services/chatbot/receptionist.ts`, `lib/chatbot/conversation.test.ts`: removed `joke` from `'off_topic'` rejections while preserving all non-venue guardrails; added `ConversationTone` & `detectConversationTone(question)` (`playful`, `sympathetic`, `empathetic`, `celebratory`, `neutral`) sent as `toneSignal` to n8n and handled natively in `buildFallbackConciergeReply` and local receptionist turns (with warm witty banter, gentle zero-rush bereavement/crisis sympathy, calming step-by-step planning empathy, and celebratory warmth); added unit test coverage.
- Live n8n workflow `Zion Concierge` (`ZSex36PYbSceaZIt`, published `activeVersionId: f512dd58-c85b-43e3-9099-02d97d5461d2`) & `services/orchestration/workflows/receptionist-chatbot.v1.json`: added `Tone Signal`, upgraded Section `## 1.`, added Section `## 1C. Emotional Intelligence: Playful Humor, Empathy, Sympathy & Hospitality`, noted automatic all-spaces inclusion across every site visit, and kept playful banter allowed in Section `## 5.` guardrails.

Verification actually executed:

- `npm run format:check` (Prettier passed across all matched files), `npm run check:design` (49/49 palette/semantic contrast checks; zero literal colors or undersized text), `npm run check:client-boundary` (879 files), `npm run typecheck` (0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), `npm run test:chatbot` (66/66 passed), and `lib/chatbot/visual-cards.test.ts` (7/7 passed).
- Live n8n `update_workflow` (`appliedOperations: 1`, `validationWarnings: []`), `get_workflow_details` verification (24 nodes, 20/20 connection keys intact), manual live draft executions `181` (playful joke `"Do you accept hugs as downpayment? haha"`, `toneSignal: "playful"`, `status: "success"`, 141 output tokens) and `182` (empathy `"I am honestly so stressed and overwhelmed planning this wedding"`, `toneSignal: "empathetic"`, `status: "success"`, 183 output tokens), and `publish_workflow` (`activeVersionId: f512dd58-c85b-43e3-9099-02d97d5461d2`).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); `npm run build` is skipped due to transient Windows sandbox `.next/` `EPERM`; live browser inspection across desktop/320px/200% zoom/reduced motion and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) / Receptionist (`01a1e870-2dee-7d41-a2bf-e588153feaff`) cross-chat handoffs remain pending.

## 27 November 2026 — Zeni direct in-chat event booking, standalone & combined site visit forms, and adaptive concise replies

User task: Enable clients to book an event directly inside Zeni; rebuild site visit scheduling with a dedicated standalone Site Visit form (no event inquiry required) AND a combined Site Visit + Event Inquiry path when clients want both; and give Zeni adaptive reply length so straightforward factual/yes-no questions receive direct, crisp, accurate answers while complex comparisons and consultative turns remain thorough.

Affected files & workflow:

- `lib/chatbot/types.ts`, `lib/chatbot/conversation.ts`, `lib/chatbot/request.ts`, `lib/chatbot/direct-booking-flow.ts`, `services/chatbot/direct-booking.ts`: added direct booking and dedicated site visit widget/action contracts (`start_direct_booking`, `submit_direct_booking`, `start_site_visit`, `start_inquiry_with_site_visit`, `submit_site_visit`; `direct_booking_form`, `booking_confirmation`, `site_visit_form`, `site_visit_summary`); implemented 5-step guided Direct Event Booking with live official package pricing, excess-pax calculation, Peak/Non-Peak and Mon–Thu Intimate Wedding checks, live double-booking prevention, atomic PostgreSQL persistence into `AdminBooking` + `Inquiry` + `InquiryActivity` + `Notification`, and confirmation email dispatch/auto-queueing; implemented dedicated Site Visit form (`visit_only` standalone vs `visit_and_inquiry` combined handoff into Event Inquiry) persisting to PostgreSQL with Monday maintenance and 6:00 PM cutoff enforcement.
- `services/chatbot/receptionist.ts`, `lib/chatbot/inquiry-flow.ts`, `lib/chatbot/visual-cards.ts`, `services/orchestration/receptionist-turn.adapter.ts`: wired direct booking, standalone site visit, and combined visit-first + inquiry flows across action buttons and natural language while preserving legacy signed operational orchestration and post-inquiry site-visit compatibility; added `responseStyleHint` (`concise` | `balanced` | `detailed`) on n8n webhook payloads.
- `lib/chatbot/format-reply.ts`, `lib/chatbot/fallback-brain.ts`, live n8n workflow `Zion Concierge` (`ZSex36PYbSceaZIt`, published `activeVersionId: 9334ee09-7f68-48af-9970-a0ab99749b7e`) & `services/orchestration/workflows/receptionist-chatbot.v1.json`: added `classifyReplyVerbosity(question)` and updated both the fallback brain and `Zion Concierge Agent` system prompt so simple yes/no or single-fact questions answer directly in 1–3 crisp sentences while multi-topic questions, comparisons, and recommendations stay rich and consultative.
- `components/chatbot/ChatBookingAndVisitWidgets.tsx`, `components/chatbot/ChatInquiryWidgets.tsx`, `components/chatbot/ChatCalendarWidget.tsx`, `components/chatbot/ChatMessage.tsx`, `components/chatbot/ChatVisualWidgets.tsx`, `components/chatbot/Chatbot.tsx`, `components/chatbot/Chatbot.module.css`: created `ChatDirectBookingFormWidget`, `ChatDirectBookingConfirmationWidget`, `ChatSiteVisitFormWidget`, and `ChatSiteVisitSummaryWidget` using strictly `styles/tokens.css` variables, 2-column paired toggle buttons, `>= 12px` typography, `:focus-visible` outlines, and `prefers-reduced-motion` support; surfaced `Book an Event` and `Arrange Site Visit` in initial quick suggestions and visual showcase cards.
- `lib/chatbot/conversation.test.ts`, `lib/chatbot/integration.test.ts`: added unit and end-to-end PGlite integration tests covering direct booking DB creation (`AdminBooking` + `Inquiry`), standalone site visit persistence without inquiry form, combined site-visit-first + inquiry continuation, Monday validation, pricing math, and adaptive concise-reply classification.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero literal colors or undersized text), `npm run check:client-boundary` (879 files), `npm run typecheck` (0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), `npm run test:chatbot` (65/65 passed), `lib/chatbot/visual-cards.test.ts` (7/7 passed), `npm run test:admin` (15/15 passed), `npm run test:developer` (6/6 passed).
- Live n8n `update_workflow` (`appliedOperations: 1`, `validationWarnings: []`), `get_workflow_details` connection verification (20/20 connection keys intact), `publish_workflow` (`activeVersionId: 9334ee09-7f68-48af-9970-a0ab99749b7e`), and live manual execution `179` (`"Are pets allowed?"`, `responseStyleHint: "concise"`, `inquiryComplete: false`) confirming `finishReason: STOP`, 36 completion tokens, and a crisp 2-sentence direct answer (180 chars).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); live browser verification across desktop/320px/200% zoom/reduced motion and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) / Receptionist (`01a1e870-2dee-7d41-a2bf-e588153feaff`) cross-chat handoffs remain pending.

## 27 November 2026 — Zeni automatic Zion pinpoint map & Contact Us map links on directions/location queries

User task: Automatically include a direct map link pinned to Zion Events Place (matching the map shown on Contact Us) whenever a client asks Zeni for directions, a map, or guidance to visit Zion.

Affected files:

- `app/contact/page.tsx`: added anchor `id="zion-map"` (`scroll-mt-28`) to the existing bottom Map & Direction section so chatbot navigation can jump straight to the embedded Zion pinpoint map and route landmarks without altering Contact Us page layout.
- `lib/chatbot/types.ts`, `components/chatbot/ChatMessage.tsx`: added optional `external?: boolean` on `ChatReplyLink` and rendered external Google Maps links as accessible `<a target="_blank" rel="noopener noreferrer">` chips with a `MapPin` icon while keeping internal Next.js `<Link>` navigation smooth.
- `lib/chatbot/visual-cards.ts`, `lib/chatbot/inquiry-flow.ts`, `lib/chatbot/fallback-brain.ts`, `config/chatbot.ts`, `lib/chatbot/visual-cards.test.ts`: automatically attach **`Open Zion Map`** (`BRAND.maps.directionsUrl` — the exact Google Maps Zion Events Place pinpoint used on Contact Us, opening in a new tab) opposite **`Contact Map & Guide`** (`/contact#zion-map`) whenever a client asks for directions, a map, route landmarks, venue address/location, or confirms an on-site visit, plus enriched fallback location/directions replies with step-by-step landmarks (`BRAND.directions`) and unit test coverage.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 contrast checks), `npm run check:client-boundary` (876 files), `npm run typecheck` (0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), `npm run test:chatbot` (64/64 passed), and `lib/chatbot/visual-cards.test.ts` (7/7 passed).

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); live browser verification (confirming new-tab Google Maps launch and `/contact#zion-map` smooth scroll) and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) / Receptionist (`01a1e870-2dee-7d41-a2bf-e588153feaff`) cross-chat handoffs remain pending.

## 27 November 2026 — Zeni complete-sentence reply preservation, sleeker button sizing, and 2-column opposite choice grids

User task: Eliminate incomplete/cut-off words and sentences in Zeni's replies (such as `• Classic to Premi` during package comparisons), reduce chatbot button and button-text sizes slightly so buttons feel sleek and balanced rather than oversized, and arrange choices opposite each other in clean 2-column pairs.

Affected files & workflow:

- `lib/chatbot/format-reply.ts`, `services/orchestration/receptionist-turn.adapter.ts`, `lib/chatbot/fallback-brain.ts`, `lib/chatbot/receptionist.ts`, `lib/chatbot/conversation.test.ts`: diagnosed the exact cut-off (`• Classic to Premi` on live n8n execution `167`, where Gemini returned a complete 3,451-character reply and `normalizeRemoteReply` sliced it mid-word at `2800` characters); added `truncateAtCompleteSentence(raw, maxLength)` that trims only at paragraph breaks, punctuated line endings, complete sentence boundaries, or clean word boundaries while stripping orphaned trailing headings/bullets; raised `normalizeRemoteReply`'s cap from `2800` to `6500` using `truncateAtCompleteSentence`; replaced blind `.slice()` calls in `fallback-brain.ts` (`850`) and `lib/chatbot/receptionist.ts` (`900`) with `truncateAtCompleteSentence(..., 1200)`; and added unit coverage in `conversation.test.ts`.
- Live n8n workflow `Zion Concierge` (`ZSex36PYbSceaZIt`, published `activeVersionId: 5a205b30-d432-42a5-a94d-23db93081fd3`) & `services/orchestration/workflows/receptionist-chatbot.v1.json`: raised `options.maxOutputTokens` from `2048` to `6144` across all 5 Gemini chat models (`Google Gemini Chat Model` and Backups 1–4) so detailed comparisons and Gemini 3 reasoning turns never hit token truncation.
- `components/chatbot/Chatbot.module.css`, `components/chatbot/ChatMessage.tsx`, `lib/chatbot/package-comparison.ts`, `lib/chatbot/inquiry-flow.ts`: scaled chatbot buttons down slightly (`34px–38px` sleek heights with `var(--type-caption)` / `12px` and `0.8125rem` / `13px` text, strictly `>= 12px` and WCAG 2.2 AA 2.5.8 compliant) and converted choice groups (`.messageActions`, `.detailsActions`, `.linkChipsRow`, `.suggestions`, `.showcaseTabRow`, `.tierPillRow`, `.eventPillGrid`, `.summaryActions`) into balanced 2-column opposite grids (`repeat(2, minmax(0, 1fr))` with odd trailing items spanning cleanly across both columns), widened `.bubbleWrapper` to `86%` with trimmer bubble padding (`11px 15px`), tightened link-chip icons to `13px`, and trimmed paired choice labels (`All Package Choices`, `Yes, Arrange Visit`, `No, Inquire Only`, `Choose Another Day`).

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 palette/semantic contrast checks; zero literal colors or undersized text), `npm run check:client-boundary` (876 files), `npm run typecheck` (0 errors), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), `npm run test:chatbot` (64/64 passed), and `lib/chatbot/visual-cards.test.ts` (6/6 passed).
- Live n8n `validate_node_config` (5/5 valid), `update_workflow` (`appliedOperations: 5`, `validationWarnings: []`), `get_workflow_details` connection verification (20/20 connection keys intact), `publish_workflow` (`activeVersionId: 5a205b30-d432-42a5-a94d-23db93081fd3`), and live manual execution `171` (`"Compare all wedding packages for 100 guests"`, `inquiryComplete: false`) confirming `finishReason: STOP` and a complete 3,288-character reply ending cleanly without truncation.

Review limits:

- Pre-existing unrelated `.codex-spreadsheet-work*` files remain untouched (`check:hygiene` excluded); live browser inspection across desktop/320px/200% zoom/reduced motion and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) / Receptionist (`01a1e870-2dee-7d41-a2bf-e588153feaff`) cross-chat handoffs remain pending.

## 27 November 2026 — Zeni compact inquiry form with Back navigation, rebuilt chatbot buttons, interpretive/custom package comparison, post-inquiry site visit flow, full outage fallback + auto-send email queue, and rebuilt CID logo / first-name email summary

User task: Rebuild Zeni's inquiry form (eliminating bulky Step 2/3 clutter and adding a compact Back button), rebuild package comparison to be interpretive and support custom package pairs without redundant forms, add natural-language return to Step 1 and fresh-form reset, deepen Zeni's consultative reasoning, rebuild all chatbot buttons with ample modern accessible sizing, add a post-inquiry site visit prompt (Yes/No → Same Day vs Another Day), implement a full-featured outage fallback brain with direct reassuring outage notice and automatic email sending on recovery, and rebuild the inquiry confirmation email with the embedded Zion logo and first-name-only greeting.

Affected files & workflow:

- `components/chatbot/ChatInquiryWidgets.tsx`, `components/chatbot/ChatCalendarWidget.tsx`, `components/chatbot/ChatMessage.tsx`, `components/chatbot/Chatbot.tsx`, `components/chatbot/Chatbot.module.css`: rebuilt Step 2 into a sleek 2-column icon+label pill grid (`.eventPillGrid` / `.eventPillBtn`), rebuilt Step 3 into compact 2-row package buttons (`.packageCompactList` / `.packageCompactBtn` with wrapping `.packageCompactTop` + full-width `.packageCompactMeta`, client-side compact price/meta fallbacks for legacy cached history, and `overflow-wrap: break-word` on buttons so flex titles can never collapse to 1 character per line), bumped `SESSION_HISTORY_KEY` to `v2` to clear stale pre-rebuild Step 3/comparison snapshots, removed the congested inline comparison wall, fixed Step 3 mid-inquiry routing in `services/chatbot/receptionist.ts` so unrelated/out-of-scope questions never re-attach `package_selector`, added compact `← Back` buttons (`.widgetBackBtn`) on Steps 2–5 and the site-visit date picker, added `select_site_visit_date` calendar mode with Monday maintenance closure blocking, added queued-email summary status (`.summaryStatusQueued`) and Optional Site Visit row, added `.degradedNoticeBanner` (`role="status"`), and rebuilt all chatbot buttons (`.widgetPrimaryBtn`, `.summaryPrimaryLink`, `.widgetSecondaryBtn`, `.widgetSecondaryBtnCompact`, `.widgetSecondaryLink`, `.widgetBackBtn`, `.guestChipBtn`, `.messageActionBtn`, `.messageActionPrimary`, `.suggestions button`, `.linkChipPrimary`, `.linkChipSecondary`, `.copyTicketBtn`, `.showcaseTabBtn`, `.tierPillBtn`, `.showcaseExpandBtn`, `.calendarNavBtn`, `.smileyButton`, `.send`, `.forget`) to meet WCAG 2.2 AA `44px` (`--layout-touch-target`) sizing with consistent `:focus-visible` rings, responsive 320px wrapping, and `prefers-reduced-motion` support using strictly `styles/tokens.css` variables.
- `lib/chatbot/types.ts`, `lib/chatbot/conversation.ts`, `lib/chatbot/request.ts`, `lib/chatbot/format-reply.ts`, `lib/chatbot/intent.ts`, `lib/chatbot/visual-cards.ts`: added `previous_inquiry_step`, `restart_inquiry`, `site_visit_decision`, `site_visit_timing`, and `select_site_visit_date` actions; extended conversation flags (`inquiryStep`, `revisitingSteps`, `siteVisitStatus`, `siteVisitPreference`, `siteVisitDate`, `outageNoticeShown`); title-cased ALL-CAPS first names cleanly (`JEROME SANCHEZ REGOYA` → `Jerome`); routed internal Zion package comparisons to `'offerings'` instead of competitor `'comparison'`; suppressed redundant `package_showcase` widgets beneath internal package comparisons.
- `lib/chatbot/package-comparison.ts`, `lib/chatbot/fallback-brain.ts`, `lib/chatbot/inquiry-flow.ts`, `services/chatbot/receptionist.ts`: implemented interpretive all-package and custom specific-package comparison engine grounded in `OFFICIAL_PACKAGES`; built Zeni's full-strength outage fallback brain (`buildFallbackConciergeReply`) with exact pax-tier savings math, budget/vibe matching, compound multi-topic FAQ synthesis, 3-step out-of-scope redirect, and direct reassuring outage notice; added natural-language Step 1 return, fresh clean form reset, explicit step jumps, and the post-inquiry Site Visit flow (Yes/No → Same Day vs Another Day with Monday closure and after-6PM checks).
- `services/orchestration/receptionist-turn.adapter.ts`, `services/chatbot/pending-inquiry-queue.ts`, `app/api/client/chatbot/route.ts`, `app/api/health/route.ts`: added cached `sharp`-optimized `192×192` PNG base64 Zion logo loader (`loadZionEmailLogoBase64`), structured degraded circuit breaker (`20s`), expanded grounded KB payload (`8×900` chars) with `comparisonRequest` and `siteVisit` metadata, and persistent PostgreSQL `EmailLog` auto-retry queue with atomic claim (zero duplicate sends) and self-stopping 30s recovery watcher.
- Live n8n workflow `Zion Concierge` (`ZSex36PYbSceaZIt`, published `activeVersionId: f81c9455-01b6-4a97-adb4-f7f2feda3aa1`) & `services/orchestration/workflows/receptionist-chatbot.v1.json`: replaced the failing `localhost:3001` HTTP logo fetch with `Prepare Zion Logo` (`n8n-nodes-base.code` v2 converting `logoBase64` into `$binary.zion_logo`), rebuilt `Send Formal Confirmation Email` with gold-framed inline `cid:zion_logo` medallion, first-name-only `Dear <strong>{firstName}</strong>,` greeting, and optional `Requested Site Visit` row, preserved node group `Complete Inquiry Storage & Email`, and upgraded `Zion Concierge Agent` and `Think` tool instructions for deeper consultative reasoning and non-redundant interpretive/custom comparisons.
- `lib/chatbot/conversation.test.ts`, `lib/chatbot/visual-cards.test.ts`, `lib/chatbot/integration.test.ts`: added unit and PGlite end-to-end tests covering ALL-CAPS first names, interpretive & custom package comparisons, Back navigation, natural-language Step 1 return & fresh reset, post-inquiry Site Visit flow, degraded outage fallback brain, and queued email auto-recovery with zero duplicate sends.

Verification actually executed:

- `npm run format:check` (`prettier --check .`): passed.
- `npm run check:design`: passed (49/49 palette/semantic contrast checks; zero new literal colors or design exceptions).
- `npm run check:client-boundary`: passed across 876 files.
- `npm run typecheck` (`tsc --noEmit`): passed (0 errors).
- `npm run lint` (`eslint . --max-warnings=0`): passed (0 errors, 0 warnings).
- `npm run test` + `visual-cards.test.ts`: passed all suites (`check-removed-features`, `test:chatbot` 63/63 across unit + PGlite integration after removing duplicate test block, `conversation.test.ts` 30/30, `test:admin` 15/15, `test:developer` 6/6, `visual-cards.test.ts` 6/6).
- Local verification of `loadZionEmailLogoBase64()` + exact live n8n `Prepare Zion Logo` Code node + `Send Formal Confirmation Email` HTML template confirmed `7,040`-byte PNG binary generation (`$binary.zion_logo`), `src="cid:zion_logo"`, `Dear <strong>Jerome</strong>,` first-name-only greeting, preserved full name in summary table, and optional Site Visit row.
- Live n8n `validate_node_config` (`valid: true`), `update_workflow` (`appliedOperations: 13`, `validationWarnings: []`), `get_workflow_details` connection/node-group check, and `publish_workflow` (`activeVersionId: f81c9455-01b6-4a97-adb4-f7f2feda3aa1`).

Review limits:

- `npm run check:hygiene` flagged pre-existing unrelated `.codex-spreadsheet-work*` files preserved untouched per workspace rules.
- `npm run build` (`next build --webpack`) encountered the Windows sandbox's transient `EPERM: operation not permitted, mkdir` error in `.next/` across retries.
- Live n8n `test_workflow` MCP tool rejected `pinData` keys for nodes inside the `Complete Inquiry Storage & Email` nodeGroup as unknown node names (n8n MCP tool drift; logic verified locally against the live exported workflow nodes without triggering real Sheets/SMTP side effects).
- Live browser visual inspection (desktop, 320px mobile, 200% text scaling / 400% zoom, keyboard focus traversal, reduced motion, real SMTP inbox rendering) and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) / Receptionist (`01a1e870-2dee-7d41-a2bf-e588153feaff`) cross-chat handoffs remain pending.

## 26 November 2026 — System reliability fixes (Prisma/PostgreSQL connection resilience, local `127.0.0.1` chatbot origin parity, n8n timeout ceiling, and Zeni link/form fixes)

User task: Diagnose and fix the active runtime issues occurring in the system.

Affected files:

- `lib/prisma.ts`, `lib/system-settings.ts`, `lib/services-packages.ts`, `services/chatbot/sources.ts`, `services/chatbot/state-store.ts`, `lib/developer/db.ts`: resolved the `prisma.$queryRaw()` `"Server has closed the connection."` errors logged during `/booking` loads by sharing a single lazy `pg.Pool` on `globalThis` (eliminating orphan `PrismaPg` pool creation on HMR), enabling TCP keepalive (`keepAlive: true`, `keepAliveInitialDelayMillis: 10_000`), adding `{ disposeExternalPool: true }` and `allowExitOnIdle: true` for clean pool shutdown, attaching missing `pool.on('error', ...)` protection to `developerDb` so dropped idle connections cannot emit uncaught process errors, and adding `withDbConnectionRetry` for automatic one-time retry on transient dropped sockets across idempotent public read queries (`getPublicSystemSettings`, `getPublicEventCategories`, `getPublicPackagesForCategory`, `getPublicPackageBySlug`, `publishedVisitorFaqs`, `visitorSources`, `findConversation`).
- `lib/chatbot/request.ts`, `app/api/client/chatbot/route.ts`, `lib/chatbot/request.test.ts`: fixed HTTP `403` rejections when opening Zeni on `http://127.0.0.1:3001` (the exact address printed by `npm run dev`) caused by Next.js exposing `localhost:3001` in `request.url` while the browser sends `Origin: http://127.0.0.1:3001`; added strict `isSameChatOrigin` matching exact-port/protocol loopback aliases while preserving strict `403` rejection of cross-site, different-port, and non-loopback origins.
- `services/orchestration/receptionist-turn.adapter.ts`: bounded the n8n receptionist webhook timeout cleanly (`5s–22s`, default `18s` instead of forcing `>= 45s`) so rate-limited upstream Gemini backup retries (`120–148s` in n8n) fall back promptly to Zeni's verified local reply well before the client's 50-second abort timeout.
- `lib/chatbot/visual-cards.ts`, `lib/chatbot/visual-cards.test.ts`, `components/chatbot/ChatInquiryWidgets.tsx`: narrowed the Testimonies link matcher so booking-guide phrasing (`"Review the steps below"`) no longer attaches a spurious `"Read Client Testimonies"` link, and bounded individual Step 1 profile fields before JSON serialization instead of slicing the JSON string at 180 characters.

Verification actually executed:

- `npm run format:check`, `npm run check:design` (49/49 contrast checks), `npm run check:client-boundary` (873 files), `npm run lint` (`eslint . --max-warnings=0`, 0 warnings), `npm run typecheck` (`tsc --noEmit`, 0 errors).
- `node --conditions=react-server --import tsx --test lib/chatbot/visual-cards.test.ts app/booking/_components/packageRecommendations.test.ts` (14/14 passed), `npm run test:chatbot` (58/58 passed), `npm run test:admin` (15/15 passed), `npm run test:developer` (6/6 passed), plus transient DB retry simulation & live 4-way concurrent Postgres burst check.
- Live Next.js dev server (`next dev --webpack --hostname 127.0.0.1`) verification confirming concurrent `/booking` + `/api/client/settings` + `/api/client/event-categories` return `200 OK` with zero `prisma:error` logs, `GET/POST /api/client/chatbot` succeed (`200 OK`) from both `http://127.0.0.1` and `http://localhost`, `"How do I book an event?"` returns `booking_guide` without false Testimonies link within the bounded timeout, and cross-site / wrong-port origins remain strictly rejected (`403`).

Review limits:

- `npm run build` compiled and passed TypeScript cleanly (`Compiled successfully`, `Finished TypeScript`) before hitting the Windows sandbox's transient `EPERM: mkdir` during static prerendering of `/_global-error`; manual browser visual verification and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) / Receptionist (`01a1e870-2dee-7d41-a2bf-e588153feaff`) handoffs remain pending.

## 26 November 2026 — Zeni instant composer clear, rebuilt calendar & inquiry forms, automatic contextual links, and visual showcase cards

User task: Fix Zeni's message input box staying filled after Send/Enter while Zeni replies; rebuild the Event Date Calendar and Step 1–5 Inquiry Form/Summary containers inside Zeni for a modern, clean, clear, interactive visual design; ensure replies are complete and automatically provide clickable Zion links whenever applicable (such as `Contact the Zion Team` on ocular visits); and present rich visual photo/form showcase containers inside Zeni when clients ask about packages, facilities, or booking/ocular visits instead of long text walls.

Affected files:

- `components/chatbot/Chatbot.tsx`: cleared `question` and closed the emoji picker immediately when `sendQuestion` submits (only restoring typed text if a non-action network/timeout error occurs), preventing messages from getting stuck in the composer while Zeni replies.
- `components/chatbot/ChatCalendarWidget.tsx`, `components/chatbot/ChatInquiryWidgets.tsx`, `components/chatbot/Chatbot.module.css`, `lib/chatbot/inquiry-flow.ts`: rebuilt the interactive Event Date Calendar, Step 1–5 Inquiry Form widgets, and Official Inquiry Summary into elevated editorial cards with top gold accent hairlines, 5-segment step progress bars, icon-prefixed inputs, rounded pill selects and day tiles, structured 2-column legend strip, and Zion's rounded-pill golden primary CTAs using strictly `styles/tokens.css` variables.
- `lib/chatbot/types.ts`, `lib/chatbot/visual-cards.ts`, `lib/chatbot/visual-cards.test.ts`, `lib/chatbot/concierge-enhancements.ts`, `services/chatbot/receptionist.ts`, `components/chatbot/ChatVisualWidgets.tsx`, `components/chatbot/ChatMessage.tsx`: added three interactive visual showcase widgets (`package_showcase`, `facility_showcase`, `booking_guide`) with real Zion photography, interactive package/space tabs, live pax/season tier pills, collapsible complete inclusions & terms, and one-click `Inquire` / `Book Now` / `Explore` CTAs; condensed verbose text walls when visual cards are shown; cleaned up `buildOcularVisitReply` with direct `Start Ocular / Inquiry Form` actions; and added `resolveContextualReplyLinks` so applicable Zion page links (`Contact the Zion Team`, `Book Now`, `Explore Facilities`, event package pages, `Read Client Testimonies`, `View Event Gallery`) render automatically beneath Zeni's messages.

Verification actually executed:

- `npx prettier --check` on all 12 modified/created chatbot files and `docs/design-change-log.md`: passed.
- `npx eslint --max-warnings=0` on all 11 modified/created chatbot TS/TSX files: passed (0 errors, 0 warnings).
- `npm run typecheck` (`tsc --noEmit`): passed (0 errors).
- `npm run check:client-boundary`: passed across 873 files.
- `npm run check:design`: passed all 49 palette/semantic contrast checks; zero new literal colors or design exceptions.
- `node --import tsx --test lib/chatbot/visual-cards.test.ts` (5/5 passed), `npm run test:chatbot` unit suites (57/57 passed), and `node --conditions=react-server --import tsx --test lib/chatbot/integration.test.ts` (1/1 PGlite integration passed — 63/63 total chatbot tests passing).

Review limits:

- Chrome remote debugging (`DevToolsActivePort`) is unavailable in this environment; manual visual checks of the rebuilt Zeni calendar, Step 1–5 forms, visual showcase cards, 320px mobile layout, keyboard focus traversal, reduced motion, `npm run build`, and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) / Receptionist (`01a1e870-2dee-7d41-a2bf-e588153feaff`) review handoffs remain pending.

## 26 November 2026 — Restored compact Recommended Packages cards with center-expanding detail modal & blurred background

User task: Restore the compact Recommended Packages card design on `/booking`, remove client-facing internal `"Fixed PDF Rate"` / `"PDF"` wording on the Venue Only flow, and implement a smooth expand-to-center modal animation with a blurred background of the remaining packages (matching the Testimonies modal interaction pattern) when a client clicks `Expand Details` on any package card.

Affected files:

- `app/booking/_components/BookingPostReviewFlow.tsx`: restored the previous compact 4-column card layout (`h-32` banner, `p-3.5` body, compact pricing strip, top 3 inclusions, `Select Package` button) with a clean `Expand Details` button per card; implemented a `createPortal` + Framer Motion (`AnimatePresence` / `motion.div`) centered detail modal that animates smoothly from the clicked card's position to the center of the viewport while blurring the backdrop and softly receding the underlying package grid, showing complete pricing/excess/hours, venue access, match reasons, categorized inclusions grid, and policy notes with `Escape`/backdrop dismissal, scroll lock, focus restoration, and `useReducedMotion()` support.
- `app/booking/_components/BookingJourneyClient.tsx`, `app/booking/_components/OfficialBookingReceipt.tsx`, `app/booking/_components/printOfficialReceipt.ts`: removed the `Fixed PDF Rate` pill badge and cleaned up internal `"PDF"` wording across Venue Only labels.

Verification actually executed:

- `npx prettier --check` on `BookingPostReviewFlow.tsx`, `BookingJourneyClient.tsx`, `OfficialBookingReceipt.tsx`, `printOfficialReceipt.ts`, and `docs/design-change-log.md`: passed.
- `npx eslint --max-warnings=0` on `BookingPostReviewFlow.tsx`: passed (0 errors, 0 warnings).
- `npm run typecheck` (`tsc --noEmit`): passed (0 errors).
- `npm run check:client-boundary`: passed across 870 files.
- `npm run check:design`: passed all 49 palette/semantic contrast checks; zero new literal colors or design exceptions.

Review limits:

- Chrome remote debugging (`DevToolsActivePort`) is unavailable in this environment; manual visual checks of the expand-to-center animation, backdrop blur, 320px mobile reflow, 200% text scaling / 400% zoom, keyboard focus restoration, `npm run build`, and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) handoff remain pending.

## 26 November 2026 — Theme-accurate package recommendation engine, structured package card briefs, and dedicated Venue Only flow

User task: Ensure the Book Now package recommendation engine evaluates the client's selected theme (`Modern`, `Classic`, `Enchanted`, `Glamorous`) alongside event type, guest count, date schedule rules, budget, and add-ons so the top recommendation is accurate; display structured brief information (inclusions, venue access, excess pax rate, hours, and expandable full inclusions & terms) on each recommended package card; and separate `Venue Only` into its own dedicated journey where Theme selection is hidden, pricing is fixed per the official PDF (`₱99,000` Non-Peak / `₱115,000` Peak for Feb, Jun & Dec, `+₱100/excess pax`, `50%` downpayment), add-ons are curated directly from the PDF (including the `₱1,500/cart` outside food/mobile cart electricity fee), and no package recommendation screen is shown after Step 5.

Affected files:

- `app/booking/_components/packageRecommendations.ts`, `app/booking/_components/packageRecommendations.test.ts`: added explicit PDF-grounded theme alignment profiles (`PACKAGE_THEME_FIT`), native add-on inclusion matching (`PACKAGE_INCLUDED_ADDONS`), strict Mon–Thu schedule gating for `Intimate Wedding`, separation of `Venue Only` from full-event package recommendations, `buildVenueOnlyQuote` with fixed `₱99k`/`₱115k` seasonal rates + excess pax + `₱1,500/cart` electricity fee + `50%` downpayment, enriched `CuratedPackage` metadata (`subtitle`, `venueAccessSummary`, `checkInTime`/`checkOutTime`, `inclusionGroups`, `policyNotes`, `basePackageName`), and 9 unit tests covering all event categories and Venue Only pricing rules.
- `app/booking/_components/BookingPostReviewFlow.tsx`: added Selected Theme to the Event Brief strip in `PackageSuggestionsView`, adaptive responsive grid columns, match-reason badges, schedule conflict notices, excess-pax and hours summary, venue access summary, full 4-bullet key inclusions, and an accessible expandable `<details>` disclosure for complete categorized PDF inclusions & terms on every card; tailored `DownpaymentView` for `Venue Only` (`Edit Details` returns directly to Step 5 Review, fixed seasonal rate labels, outside cart electricity line item, and 30-day balance/credit card notice).
- `app/booking/_components/BookingJourneyClient.tsx`, `app/booking/_components/JourneyMountainMap.tsx`: created a dedicated `Venue Only` flow that updates progress milestones (`Guest Scale`, `Date & Fixed Rate`), hides Theme selection in Step 2 and Step 5 inline edit, replaces Step 3 Budget Range with the Fixed Official Venue Only Rate (`₱99,000` Non-Peak / `₱115,000` Peak) breakdown and PDF-curated Venue Only add-ons (with inline cart counter for `₱1,500/cart` electricity), updates the Live Overview sidebar, routes directly from Step 5 to Downpayment (skipping `suggestions` completely), and passes `eventTheme` + `isVenueOnly` cleanly into recommendations, downpayment, receipt, and inquiry submission.
- `app/booking/_components/OfficialBookingReceipt.tsx`, `app/booking/_components/printOfficialReceipt.ts`: added `eventTheme` display for standard events, fixed seasonal rate & `Outside Food / Mobile Cart Electricity` line items for Venue Only, and tailored Venue Only totals/balance labels on both the screen receipt and printable PDF receipt.

Verification actually executed:

- `node --import tsx --test app/booking/_components/packageRecommendations.test.ts`: passed (9/9 tests).
- `npx prettier --check` on all 7 booking files and `docs/design-change-log.md`: passed.
- `npx eslint --max-warnings=0` on all 7 booking files: passed (0 errors, 0 warnings).
- `npm run typecheck` (`tsc --noEmit`): passed (0 errors).
- `npm run check:client-boundary`: passed across 869 files.
- `npm run check:design`: passed all 49 palette/semantic contrast checks; zero new literal colors or design exceptions.

Review limits:

- Chrome remote debugging (`DevToolsActivePort`) is unavailable in this environment; manual visual checks at desktop, 320px mobile, 200% text scaling / 400% zoom, keyboard focus traversal, `npm run build`, and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) handoff remain pending.

## 26 November 2026 — Book Now Step 1 descriptions, Step 2 event themes, and removal of Zeni concierge pre-fill banner

User task: Match the Step 1 descriptions of `Gender Reveal` and `Venue Only` to the concise, price-free tone of the other celebration choices; replace Step 2 package cards with the four curated event themes (`Modern`, `Classic`, `Enchanted`, `Glamorous`) using revised and enhanced descriptions; and completely remove the Zeni Virtual Concierge inquiry auto-prefill banner and automatic chatbot fetch feature on `/booking`.

Affected files:

- `app/booking/page.tsx`: wrapped `<BookingJourneyClient />` in `<Suspense fallback={null}>` to support `useSearchParams()` cleanly during static and dynamic rendering.
- `app/booking/_components/BookingJourneyClient.tsx`: updated `Gender Reveal` (`Scenic sunset reveals with curated styling`) and `Venue Only` (`Exclusive hall & garden space for your custom setup`) taglines in Step 1; replaced Step 2 package selection with the 4 `EVENT_THEMES` (`Modern`, `Classic`, `Enchanted`, `Glamorous`) with micro-taglines and enhanced descriptions across Step 2, Step 5 Review/Inline Edit, Live Overview sidebar, and submission summary; removed `conciergeTicket`, the `Pre-filled from your Zeni Virtual Concierge Inquiry` banner, `[Zeni Virtual Concierge Ticket: ...]` note injection, and the automatic `/api/client/chatbot` fetch.
- `app/booking/_components/JourneyMountainMap.tsx`: updated Step 2 milestone label to `Theme & Guests` and added `Venue Only` milestone icons.

Verification actually executed:

- `npx prettier --write` / `--check` on `app/booking/page.tsx`, `app/booking/_components/BookingJourneyClient.tsx`, `app/booking/_components/JourneyMountainMap.tsx`, and `docs/design-change-log.md`: passed.
- `npx eslint --max-warnings=0` on `app/booking/page.tsx`, `app/booking/_components/BookingJourneyClient.tsx`, and `app/booking/_components/JourneyMountainMap.tsx`: passed (0 errors, 0 warnings).
- `npm run typecheck` (`tsc --noEmit`): passed (0 errors).
- `npm run check:client-boundary`: passed across 869 files.
- `npm run check:design`: passed all 49 palette/semantic contrast checks; zero new literal colors or design exceptions.

Review limits:

- Chrome remote debugging (`DevToolsActivePort`) is unavailable in this environment; manual visual checks at desktop, 320px mobile, 200% text scaling / 400% zoom, keyboard focus, and `npm run build` remain for visual review and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) handoff.

## 26 November 2026 — Literal interactive package flipbook inside event booklets & unified Facilities Venue Only card

User task: Remove the external Heyzine iframe inside the event package booklet and remove all packages displayed outside/below the booklet so no packages are visible on any event package page until the visitor opens the booklet; rebuild the booklet itself into a literal interactive 3D page-turning flipbook containing the official PDF packages (and live DB overrides); and rebuild the Venue Only container inside `/facilities` to match the exact design, alternating layout, hover elevation, and image zoom animations of the three facility cards.

Affected files:

- `components/events/PackageFlipbook.tsx`, `components/events/PackageFlipbook.module.css`: removed the external Heyzine iframe completely and rebuilt the hardcover booklet into a literal interactive flipbook with stacked paper edges, 3D hardcover opening (`rotateY(-165deg)`), realistic 3D turning-leaf animations (`turnPageNext`/`turnPagePrev` + animated paper sheen overlay, with `prefers-reduced-motion` support), an interactive Table of Contents page, individual bound package pages with live pax-tier/season selector pills, clean direct categorized official inclusions (no duplicate highlight lists or redundant Ask Zeni buttons), a single focused `Book This Package` pre-fill CTA, and an expandable Full-Screen Two-Page Open Book Spread reader with chapter tabs and keyboard ArrowLeft/ArrowRight/Escape navigation. Package content stays completely unmounted when the cover is closed so zero packages appear until opened.
- `components/events/PackageLayout.tsx`: removed the standalone below-booklet package showcase (`OfficialPackagesShowcase.tsx` and `OfficialPackagesShowcase.module.css` deleted) and passed `bookingEventType` and `livePackages` directly into `PackageFlipbook`.
- `components/client/FacilitiesShowcase.tsx`: moved the Venue Only container directly into the main facilities showcase list as Venue `04`, matching the exact proportion, `<FadeIn>` entrance, `lg:grid-cols-12` alternating image/content layout, `rounded-[2rem]` translucent glass card, `hover:-translate-y-1` elevation, `duration-[1400ms] group-hover:scale-[1.055]` photo zoom, top-left floating pill badge, bottom editorial title/numeral overlay, gold hairline divider, 4-item feature pill grid, and single matching rounded CTA button of the three facility cards with zero redundant extra boxes or nested disclosures.

Verification actually executed:

- `npx prettier --check` on `PackageFlipbook.tsx`, `PackageFlipbook.module.css`, `PackageLayout.tsx`, `FacilitiesShowcase.tsx`, and `docs/design-change-log.md`: passed.
- `npx eslint --max-warnings=0` on `PackageFlipbook.tsx`, `PackageLayout.tsx`, and `FacilitiesShowcase.tsx`: passed (0 errors, 0 warnings).
- `npm run typecheck` (`tsc --noEmit`): passed (0 errors).
- `npm run check:client-boundary`: passed across 869 files.
- `npm run check:design`: passed all 49 palette/semantic contrast checks; zero new literal colors or design exceptions.

Review limits:

- Chrome remote debugging (`DevToolsActivePort`) is unavailable in this environment, so manual visual verification of the 3D flipbook opening/page-turn animations, 320px mobile reflow, 200% text scaling / 400% zoom, keyboard focus ring traversal, and `npm run build` remain for visual review and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) handoff.

## 26 November 2026 — Official 13-page Zion Packages PDF integration across Client, Book Now, Admin & Zeni

User task: Feed all contents of the official 13-page Zion Events Place Packages PDF across the entire Zion system — dedicated packages on every client event package page, the Book Now flow, Admin Panel Services & Packages database, Facilities Venue Only rental, Zeni Virtual Concierge chatbot, and the published n8n concierge workflow.

Affected files & systems:

- `config/official-packages.ts`: created the single canonical catalog for all 7 official event categories (`Weddings`, `Debuts`, `Birthdays & Milestones`, `Gender Reveal`, `Christmas Party`, `Christening`, `Venue Only`) and all 13 official PDF packages (`Zion Classic`, `Zion Premium`, `Zion Ultimate`, `Intimate Wedding`, `Zion Essential (Debut)`, `Zion Premium Hassle-Free (Debut)`, `Zion Essential — The Elegant Celebration`, `Zion Prestige — The Ultimate Milestone Celebration`, `Classic Gender Reveal`, `Premium Gender Reveal`, `Zion Christmas Package — "Starry Night"`, `Christening Package`, and `Venue Only`) with exact pax tiers, excess per-head rates, schedule restrictions (Mondays–Thursdays for Intimate Wedding), Peak Season months (Feb/Jun/Dec for Venue Only), exclusions, payment terms, effective dates, and categorized inclusions.
- `components/events/OfficialPackagesShowcase.tsx`, `components/events/OfficialPackagesShowcase.module.css`, `components/events/PackageLayout.tsx`: added an interactive, token-compliant Official Event Packages showcase inside `#packages` on all 6 client event pages (`/events/weddings`, `/events/debuts`, `/events/birthdays`, `/events/christening`, `/events/gender-reveal`, `/events/christmas-party`) using strictly `styles/tokens.css` variables, >= 12px typography, >= 44px touch targets, accessible `<details>` complete inclusion disclosures, interactive pax-tier selectors, live published DB synchronization via `getPublicPackagesForCategory`, cross-applicable celebration packages, a dedicated Venue Only rental card, and pre-filled `Book This Package` links to `/booking`.
- `components/client/FacilitiesShowcase.tsx`: added the official Venue Only rental section (`#venue-only`) showing Non-Peak (`₱99,000`) and Peak Season (`₱115,000` for Feb/Jun/Dec) rates, inclusions, payment terms, outside cart electricity exclusion, and direct Book Venue Only CTA.
- `app/booking/_components/packageRecommendations.ts`, `app/booking/_components/BookingJourneyClient.tsx`: replaced legacy placeholder tiers (`Zion Signature`, `Zion Grand`) with dynamic event-dedicated official PDF packages, added `Venue Only` to Step 1, updated event-specific budget ranges, implemented exact pax-tier + excess-head + Venue Only Peak Season (`50%` down payment) quote calculations, and added Step 3 advisories for Intimate Wedding weekday scheduling and Venue Only peak months.
- `scripts/seed-official-packages.ts`, `lib/services-packages.ts`, `components/admin/Forms.tsx`: seeded all 7 official `EventCategory` records and 13 official `Package` records (with full `PackageInclusion` items and matching `PackageVersion` snapshots) into PostgreSQL for Admin Services & Packages and public APIs, reconciled the legacy `weddings` slug cleanly into `wedding-reception`, archived the stale empty placeholder package, and added `Venue Only` to Admin's staff booking form.
- `config/chatbot.ts`, `services/chatbot/sources.ts`, `lib/chatbot/inquiry-flow.ts`, `lib/chatbot/slots.ts`, `lib/chatbot/concierge-enhancements.ts`, `services/chatbot/receptionist.ts`, `lib/chatbot/conversation.test.ts`, `lib/chatbot/integration.test.ts`, `services/orchestration/workflows/receptionist-chatbot.v1.json`, and published n8n workflow `Zion Concierge` (`ZSex36PYbSceaZIt`): synchronized Zeni's backup sources, DB snapshot formatting (including `excessPaxFee`), Step 2/Step 3 interactive selectors & comparison panel, slot/edit matching, and live n8n agent system prompt with all 13 official PDF packages.

Verification actually executed:

- `npx tsx scripts/seed-official-packages.ts`: synced all 7 official `EventCategory` records and 13 official `Package` records (with inclusions & version snapshots) into PostgreSQL, reconciled legacy `weddings` slug -> `wedding-reception`, and archived the stale empty placeholder package.
- Live `GET http://localhost:3001/api/client/event-categories`, `/api/client/event-categories/wedding-reception/packages`, and `/api/client/event-categories/weddings/packages`: verified 7 active categories and 13 active packages returned cleanly (4 Weddings: Intimate Wedding `170000`, Zion Classic `199000`, Zion Premium `299000`, Zion Ultimate `385000`; 2 Debuts; 2 Birthdays & Milestones; 2 Gender Reveal; 1 Christmas Party; 1 Christening; 1 Venue Only).
- Published n8n workflow `Zion Concierge` (`ZSex36PYbSceaZIt`, active version `912e7760-7c39-47f3-8691-ccd02f1d155f`) and synced `services/orchestration/workflows/receptionist-chatbot.v1.json`: verified all 24 nodes, 20 connections, 1 node group, and official PDF pricing preserved.
- `npx prettier --check` on all 20 modified/created files: passed.
- `npx eslint --max-warnings=0` on all 17 modified/created TS/TSX files: passed (0 errors, 0 warnings).
- `npm run typecheck` (`tsc --noEmit`): passed (0 errors).
- `npm run check:client-boundary`: passed across 871 files.
- `npm run check:design`: passed all 49 palette/semantic contrast checks; zero new design exceptions or literal colors.
- `npm run test:chatbot`: 58/58 tests passed, 0 failed.
- `npm run test:admin`: 15/15 tests passed, 0 failed.

Review limits:

- Live Chrome DevTools rendering checks could not attach because Chrome remote debugging (`DevToolsActivePort`) is unavailable on this machine; manual visual checks at desktop, 320px mobile, 200% text scaling / 400% zoom, keyboard focus, reduced motion, and `npm run build` (avoided while `next dev` runs on port `3001`) remain pending review alongside Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) and panel owner handoffs.

## 26 November 2026 — Testimonies carousel rebuild and exact 4-second auto-rotation fix

User task: Rebuild the public Testimonies carousel container and fix the first-visit slow/stalled automatic rotation so entries reliably rotate every 4 seconds.

Affected files:

- `components/client/TestimonialSection.tsx`, `components/client/TestimonialSection.module.css`: rebuilt the Testimonies container using existing `styles/tokens.css` variables (`--palette-gold-soft`, `--palette-paper`, `--palette-gold`, `--text-primary`, `--text-muted`, `--text-accent`, `--palette-client-button`). Eliminated the sequential `/api/client/settings` → `/api/client/testimonies/featured` waterfall by loading both endpoints in parallel; removed the whole-card `onMouseEnter` hover freeze that silently stalled first-visit rotation whenever the scrolled card passed beneath a stationary pointer; implemented a deterministic `4000ms` single-shot timer that starts cleanly on viewport entry (`IntersectionObserver`, threshold `0.05`), resets cleanly on manual Previous/Next selection and tab visibility return, and respects `prefers-reduced-motion: reduce` via the shared `useReducedMotion` hook. Per follow-up user instruction, removed the slide-dot/progress/pause controls row and restored the original Playfair Display serif typography (`--font-zion-serif`, `--type-section-title`, `--weight-medium`) on the "Testimonies" heading while preserving fixed-height stage stability, higher-contrast event dates (`--text-muted`), and arrow-key navigation on Previous/Next controls.

Verification actually executed:

- `npx prettier --check` on `TestimonialSection.tsx`, `TestimonialSection.module.css`, and `docs/design-change-log.md`: passed.
- `npx eslint --max-warnings=0 components/client/TestimonialSection.tsx`: passed (0 errors, 0 warnings).
- `npm run typecheck` (`tsc --noEmit`): passed (0 errors).
- `npm run check:client-boundary`: passed across 867 files.
- `npm run check:design`: passed all 49 palette/semantic contrast checks; zero new design exceptions or literal colors.

Review limits:

- Live Chrome DevTools verification could not connect because Chrome remote debugging (`DevToolsActivePort`) was unavailable during this pass; manual visual checks across desktop, 320px mobile, 200% text scaling / 400% zoom, keyboard focus, reduced-motion playback, and `npm run build` remain unverified. Cross-chat handoff to Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`) is pending.

## 26 November 2026 — Zeni Virtual Concierge full-year calendar, guided inquiry flow, clean prose formatting, and formal email automation

User task: Rebuild Zeni's calendar replies into an actual full-year interactive calendar with all 5 date-status indicators (available, booked/ongoing event, holiday, available with concurrent inquiry, admin unavailable); expand launcher greeting bubbles to highlight event inquiries; enforce formal, clean, asterisk-free prose and eliminate repeated greetings; preserve ongoing conversations when clicking cross-page triggers such as Facilities' "Arrange a site visit"; enforce a strict 7-field completeness gate before saving inquiries to Google Sheets; render an interactive inquiry summary card with ticket number; add a formal logo-branded HTML confirmation email node (with Spam/Junk delivery notice) in n8n; and implement the 5-step guided inquiry flow (basic contact form -> first-name personalization -> event type buttons -> package buttons with comparison & Q&A -> guest count -> full-year calendar, with automatic date-first pre-fill).

Affected files:

- `lib/chatbot/types.ts`, `lib/chatbot/format-reply.ts`, `lib/chatbot/inquiry-flow.ts`, `lib/chatbot/request.ts`, `lib/chatbot/conversation.ts`: added structured `ChatReplyWidget` union (`inquiry_form`, `event_selector`, `package_selector`, `guest_selector`, `calendar`, `inquiry_summary`), prose sanitizer and semantic block parser (zero raw `*`/`**`, leading-greeting deduplication), strict 7-field `isInquiryComplete` gate, and guided-inquiry builders.
- `components/chatbot/ChatCalendarWidget.tsx`, `components/chatbot/ChatInquiryWidgets.tsx`, `components/chatbot/ChatMessage.tsx`, `components/chatbot/Chatbot.module.css`: added full-year interactive calendar widget (month/year controls, 5 status indicators + legend), inline contact form with persistent labels and validation, clickable event/package/guest selectors, side-by-side package comparison panel, modern inquiry summary card with Ticket Number copy button and Book Now auto-fill link, and semantic prose/list rendering using strictly existing `styles/tokens.css` variables.
- `config/chatbot-receptionist.ts`, `components/chatbot/ChatLauncher.tsx`: expanded rotating launcher greeting bubbles to invite both event inquiries and general questions.
- `components/chatbot/OpenChatbotButton.tsx`, `components/chatbot/Chatbot.tsx`: changed cross-page open default to `reset = false` and persisted active conversation history across route changes in `sessionStorage` so clicking "Arrange a site visit" continues the active chat instead of wiping it.
- `services/chatbot/receptionist.ts`, `services/orchestration/receptionist-turn.adapter.ts`, `services/orchestration/workflows/receptionist-chatbot.v1.json`: wired guided inquiry steps, live booked and concurrent inquiry date loading (opaque ISO dates only), deterministic 7-field n8n finalization (`finalizeInquiryViaN8n`), and synced the published `Zion Concierge` (`ZSex36PYbSceaZIt`) workflow export with Google Sheets upsert + embedded-logo formal HTML confirmation email via `SMTP account`.
- `lib/chatbot/conversation.test.ts`, `lib/chatbot/integration.test.ts`: added unit and PGlite HTTP integration coverage for clean prose sanitization, strict 7-field completeness gating, date-first auto-fill, package comparison, and interactive widget serialization.

Verification actually executed:

- `npx prettier --check` on all modified/new files: passed.
- `npx eslint --max-warnings=0` on all modified/new TS/TSX files: passed (0 errors, 0 warnings).
- `npm run typecheck` (`tsc --noEmit`): passed (0 errors).
- `npm run check:client-boundary`: passed across 866 files.
- `npm run check:design`: passed all 49 palette/semantic contrast checks; zero new design exceptions.
- `npm run test:chatbot`: 58/58 tests passed, 0 failed.
- Live API check (`http://localhost:3001/api/client/chatbot` + published n8n `ZSex36PYbSceaZIt`): verified Turn 1 greeting (zero asterisks), Turn 2 visiting-hours/site-visit reply on the same session (no repeated greeting, zero asterisks), Turn 3 date-first calendar widget + concurrent-inquiry status + inquiry prompt, and Turns 4–8 guided flow (`inquiry_form` with pre-filled date -> `event_selector` using first name -> `package_selector` -> `compare_packages` -> `guest_selector`), followed by session cleanup without creating dummy Sheet rows or emails.

Review limits:

- `npm run build` was not run during this pass to avoid colliding with the active `next dev` server on `localhost:3001`.
- Manual browser rendering checks at 320px mobile width, 200% text scaling / 400% zoom, keyboard/screen-reader walkthroughs, light/dark visual inspection, and live SMTP inbox delivery for a real client email remain to be visually verified by the user and Design Checker (`01a1e7c9-e34b-7a63-9beb-e82e9a11736e`, pending handoff since cross-chat messaging is unavailable from this session).

## 22 November 2026 — Zeni client chatbot design layout rebuild & greeting enhancements

User task: Rebuild the client chatbot (Zeni) matching the user-provided design layout mockup, enhance the greeting bubble layout, prevent glitch/vanishing caused by background objects, elevate the chatbot in front of the client panel, and apply `#FFE1AF` to the conversation canvas.
Affected files:

- `styles/tokens.css`: updated conversation canvas token to `#ffe1af` (`--palette-chat-canvas: #ffe1af`, matching approved `--palette-admin-peach`), added `--palette-chat-bubble: #c1b178`, `--palette-chat-pill: #fff5d3`, `--palette-chat-send: #ddcb8d`, `--palette-chat-border: #211610` and `--chat-*` semantic tokens.
- `components/chatbot/ChatLauncher.tsx`: fixed greeting bubble vanishing glitch by removing aggressive obstruction hiding triggered by page controls; layered launcher in front of client panel; streamlined greeting bubble to display solely the greeting text without extraneous badges or dismiss buttons.
- `components/chatbot/ChatLauncher.module.css`: elevated dock to `z-index: 999`; redesigned speech bubble with angled tail directed at Zeni mascot, centered greeting typography, `20px 20px 4px 20px` border radius, refined typography, smooth transitions, and elevated drop shadow.
- `components/chatbot/ChatAvatar.tsx`: upgraded avatar containers with circular dark border frames (`1.5px solid var(--chat-border)`), framing Zeni's portrait and visitor icon.
- `components/chatbot/ChatMessage.tsx`: rebuilt message turns to align with layout specifications. Assistant turns display "Zeni" top-left, circular avatar on left, and olive-gold bubble with high-contrast dark ink text. Visitor turns display "You" top-right, olive-gold bubble, and circular avatar on the right. Typing indicator renders as an olive-gold pill with animated dots.
- `components/chatbot/Chatbot.tsx`: rebuilt header with avatar, serif "Zeni" title, "Virtual Receptionist" subtitle, options menu, and close button. Integrated quick suggestion pills ("About Us", "Packages", "FAQ", "Visiting Hours", "Prices"). Rebuilt bottom composer with circular greeting smiley button, elongated pill input field, and circular gold send button with paper-airplane icon.
- `components/chatbot/Chatbot.module.css`: elevated dialog to `z-index: 10000` (in front of all panel elements); updated `.dialog`, `.conversation`, and `.composer` backgrounds to `var(--chat-surface-page)` (`#FFE1AF`); full responsive styling with 28px border-radius, olive-gold bubbles `#c1b178`, cream pills `#fff5d3`, touch targets >= 44px, and reduced-motion support.

Verification:

- `npm run check:design`: passed with 49 palette/semantic contrast checks; WCAG 2.2 AA text contrast > 7.5:1.
- `npm run check:client-boundary`: passed across 800 files.
- `npm run check:hygiene`: passed.
- `npx tsc --noEmit`: passed with 0 errors.
- `npm run test:chatbot`: 54/54 tests passed.
- `npm run lint`: passed with 0 warnings.

## 22 November 2026 — Zeni receptionist workflow and operational boundaries

User task: thoroughly review the supplied 971-line receptionist workflow and
implement it with Orchestrating buddy. The user's clarification makes the admin
calendar authoritative for schedule checks, the published client/admin information
authoritative for business facts, and separate future offering files an additional
reviewed knowledge input. Sample prices, policies and successful dialogues in the
specification were treated as examples rather than factual instructions.

Receptionist owns the conversation/state/source/API implementation in lib/chatbot,
services/chatbot and app/api/client/chatbot; the additive prisma/receptionist.sql,
installer, focused tests, public facility-data extraction and workflow documents.
Orchestrating buddy owns the strict request/result contract, signed adapter,
calendar/dispatch and inactive n8n artifacts. Client owns the separately requested
chat presentation/compact geometry and its entry below. Admin/client/developer and
Design Checker confirmed no overlapping reservation before the shared schema,
package command and architecture-document changes. The launcher, supplied assets,
Footer, shared tokens, staff authentication, private admin workflows and developer
knowledge-feed permissions were preserved.

Visible/behavioral scope: S0–S7 conversation stages, intent/scope/identity routing,
explicit missing-field collection, remembered details, confirmed corrections,
published-option matching, respectful withdrawal, separate terms and sending
permission, source disclosures, timestamped property-wide calendar checks, consented
staff intake, revision conflicts, interrupted-turn recovery and stable retries.
The Client-owned native modal, initial reverse Tab, Escape/focus return, composer
keyboard/IME handling, avatars, pending bubble, outside-pointer dismissal, compact
size and contextual Forget action remain integrated. Public palettes, type and
spacing reuse existing tokens; no competing visual foundation was introduced.

Privacy/outcome contract: opaque HttpOnly cookie and AES-GCM encrypted state are
separate from staff/developer identity. Saved details expire after 24 hours without
sliding extension; browser bubbles retain 20 exchanges and clear on reload. Expired
rows are physically purged on new-session creation, not by a promised timed job.
Forget removes this session/ledger and does not cancel bookings or erase submitted
inquiries. Recognized credential/identity-document attempts are withheld before
pending-command storage. This pattern guard is not universal sensitive-data detection.

Availability loads only an id marker for strict CONFIRMED overlaps on the one
Zion Events Place resource. Public hall/garden/pool IDs conservatively alias it;
adjacent intervals remain allowed. No client, note, payment, reference or staff
record is disclosed. A clear calendar result is advisory and timestamped, not a
hold or reservation. Booking/reschedule/cancel mutations remain disabled behind
the signed, persisted adapter until an authoritative W2 exists. No n8n workflow
was activated or executed. No settlement, hold or confirmation was manufactured.
Consented escalation commits one normal NEW inquiry, activity and notification
before reporting staff-intake success; it promises neither a booking nor email
delivery or a response deadline.

Published FAQ/package-version visibility guards remain. Public category/facility
copy shares website configuration; only recognized reviewed paymentRule metadata
is projected from admin policy. Private instructions/contracts/staff identities
and developer documents are excluded. The actual local database had zero published
package records and zero reviewed policies at the readiness check. Future offering
files have not been ingested; unverified rates/capacities remain staff questions.

Concrete findings and corrections:

- Design Checker found that an information question mentioning the venue email
  could replace the visitor contact. Capture now requires an explicit own-contact
  statement, self-identification, standalone contact or a non-question contact-field
  answer. Pure and committed-inquiry regressions preserve the visitor email/phone.
- Restored operational status lacked freshness. Observation/expiry metadata and a
  stale projection now accompany summaries and receipt replays. Effective freshness
  is the earlier of the result deadline and observation plus five minutes; historical
  confirmed status/reference is retained without implying cancellation. Fresh checks
  and staff verification do not silently resubmit a mutation.
- The primary hours reply omitted Sunday and appointment-only while citing all
  facts in a collapsed source. The complete short visits fact set is now in the
  primary reply, with a regression and final desktop/mobile dark frames.
- The expanded-text fixture exposed a collapsed transcript and hidden outer
  overflow. Client corrected its owned CSS: nonzero transcript track, actual outer
  scrolling, nested scroll chaining and bounded mobile decorative/close geometry.
  The final 32px-root test measured a 227px transcript, 502/1095px outer height/scroll,
  auto overflow and 270/270px width. A verified non-textarea inner DIV wheel target
  moved outer scroll 467 to 0 and exposed the header. The earlier horizontal-only
  result and programmatic focus access were not sufficient and are superseded.

Design Checker closed the contact/freshness/hours findings by read-only source and
regression-assertion inspection; it did not independently execute our test suite.
Final source/artifact re-review also closed the panel enlarged-text clipping and
rendered hours findings. Design Checker independently inspected the corrected CSS,
six layout records, non-textarea wheel receipt, final frames and gate receipts,
and matched all 41 recorded source hashes. It did not independently replay the
browser or run a duplicate gate. The scoped findings are closed within those
boundaries; the central whole-page reflow finding remains open.

Actually executed checks before the final gate: strict TypeScript and focused lint;
53 combined chatbot/orchestration tests before the hours regression, then all 21
conversation tests including that regression; real default-query fixture overlap
and adjacency, no private-event leakage, encrypted state/ledger/RLS/isolation,
consented intake deduplication, interrupted recovery, stale GET/replay and safe
failure paths. The local-only additive installer created and checked two private
tables; no existing records were changed. A live localhost:3001 greeting returned
200 and its anonymous test memory was erased; no live inquiry or booking was created.

Final compact-UI browser checks used only localhost:3013 disposable PostgreSQL and
ephemeral keys. The actual visitor flow passed: explicit calendar consent, advisory
result, own-summary reload, committed staff inquiry, venue-email question preserving
visitor contact, and a forced network failure followed by the same action/turn-ID
retry. Initial reverse Tab, multiline draft across Escape/reopen and a 600-character
draft at 320px passed. The separate stricter layout pass checked light/dark, stable
32px-root text, actual outer-wheel access, 320x200 composer access and static labelled
typing under emulated reduced motion. The corrected hours facts appeared before
source expansion. Logs/receipts: outputs/receptionist-browser.log,
receptionist-browser-checks.json, receptionist-layout-browser.log and
receptionist-layout-checks.json. An early attempt encountered a development reload;
an immediate font override also reset before measurement. Stable source/style
replays and explicit geometry/user-scroll checks replaced those intermediate results.

Evidence: C:/Users/jerom/.codex/visualizations/2026/11/22/01a1e870-2dee-7d41-a2bf-e588153feaff/.
Final frames include workflow-empty-desktop.jpg, workflow-calendar-desktop.jpg,
workflow-restored-desktop.jpg, workflow-inquiry-success.jpg, workflow-network-error.jpg,
workflow-mobile-light.jpg, workflow-mobile-dark.jpg, workflow-text-200.jpg,
workflow-reflow-short.jpg and workflow-hours-{mobile,desktop}-dark.jpg. The diagnostic
text-200 frame records the finding, not the accepted correction. All inquiry/price
data in browser evidence belongs to the disposable demonstration fixture.

Full integrated npm run format and unchanged npm run verify passed exit 0. Logs:
outputs/receptionist-workflow-final-format.log and
outputs/receptionist-workflow-final-verify.log. Actual gate: 49 design-foundation
checks, 798-file public boundary, architecture/hygiene, strict TypeScript, 75 passing
tests (54 chatbot/orchestration, 15 administrator, 6 developer), zero-warning lint
and production build. The original gate process survived the interrupted chat;
Client observed its exit and the receptionist owner independently recovered its
exit-0 receipt and inspected the logs. Process-local 768MB heap, one-core affinity,
CIRCLE_NODE_TOTAL=2 and isolated Next output limited memory pressure; all required
checks remained unchanged and the command restored its runtime settings.

Client stopped its disposable preview and restored only validated generated
TypeScript metadata. Both tsconfig.json and next-env.d.ts exactly match the
receptionist's pre-gate snapshots. All 41 recorded application/source hashes match
the pre-gate receipt; all six preserved launcher/Footer/config/asset hashes match
their baseline. Client also checked its five UI hashes and post-cleanup formatting,
types and diff whitespace. The receptionist's post-cleanup global format check
passed. No workflow application change followed its passing gate; subsequent
user-requested launcher refinements are separately owned work.

Limits: 32px-root user CSS is text-scaling emulation, not an OS preference or actual
400% browser zoom. The 320x200 viewport establishes short-height reflow only. The
full page expands to 640px under the shared 20rem minimum; that separate foundation
finding remains open in the central entry below. Screen readers, real devices and
virtual keyboards, nonzero safe areas, every route/contrast blend, forced real
timeout, hidden-tab transitions and real W2 settlement/confirmation were not
established by this review. Operational status variants are contract-tested with
fixtures, not proof of a deployed booking/payment service. No model, future-file
knowledge publication, business KPI/persona acceptance, deployment or universal
accessibility conformance is claimed.

## 22 November 2026 — Open shared root-font reflow finding

Status: open. The standing design/engineering task covers the current application
and future changes. This entry centralizes the shared finding; it records no
application fix or accessibility-conformance pass.

Source: app/globals.css applies min-width: var(--layout-min-width) to html and
overflow-x: clip to html/body. styles/tokens.css defines that minimum as 20rem.
At a 32px root font the minimum resolves to 640px, despite the 100% maximum width.
Clipping excess width does not make the page content reflow into a 320px viewport.
These shared rules can affect public, administrator and developer surfaces where
they apply. No shared CSS, tokens or exception inventory was changed for this record.

Evidence and limits: the receptionist owner reported the public-page root-font
fixture and document width; Design Checker and the admin owner independently
inspected the shared source. Early immediate font overrides could reset during
development rendering, so those snapshots do not establish stable scaling. The
later stable 32px-root observation and source arithmetic establish this finding.
They are not native 200% text/400% browser zoom, real-device or independent
administrator/developer runtime passes. Normal-root 320px checks do not close it.
The admin-side scope and limits are also recorded in [admin-panel.md](admin-panel.md).

A separate confirmed chat-panel defect at the same enlarged root collapsed its
transcript and clipped its oversized header/composer. Client owns that scoped CSS
correction; the receptionist owner owns its stable-scale/user-scroll retest and
integrated evidence/gate. A saved panel correction, bounded panel width or
programmatic focus access does not close this shared whole-document finding.

Coordination: all four existing panel owners were notified. Admin recorded its
source-only limitation; Client and Receptionist agreed to a brief shared-log hold
for this central entry, preserving their feature records. Design Checker owns the
central finding record. Ownership of a future shared-source correction must be
coordinated before edits, with affected public/admin/developer reflow, supported
themes, keyboard/focus, menus/dialogs and relevant state checks. The design standard
and unchanged verification gate remain applicable; no exception or suppression
authorizes acceptance of this defect.

Validation: the focused Prettier write/check passed. A comparison with normalized
line endings confirmed that all preceding feature/history entries were preserved.
No duplicate application tests, browser session, preview or integrated gate was run.

## 21 November 2026 — Dashboard purpose, Revenue emphasis and inset header

User task: add one short purpose sentence below the greeting; present the cards in
the exact order/case Total Revenue, Total Bookings, Upcoming Events, Pending
Inquiries; use #FFE1AF for Revenue; and rebuild the admin header container using
the supplied rounded inset reference. The reference concerns the container, not its
sample search, mail or account content. Admin panel developer confirmed no overlap
and handed this source scope to Design Checker before edits.

Scope: components/admin/DashboardGreeting.tsx, DashboardKpis.tsx,
DashboardKpis.module.css and admin.module.css; docs/admin-panel.md,
dashboard-kpi-contract.md and this record. AdminShell.tsx is unchanged in the final
implementation. Aggregate/report definitions, workflows, APIs, chart cleanup,
Analytics Current snapshot labels, sidebar identity and other panels are retained.
No shared token or dependency changes were needed.

The purpose sentence reads: "Track revenue, bookings, upcoming events, and pending
inquiries in one place." It uses 16px body text and wraps naturally. Revenue uses
the existing --admin-peach token (#FFE1AF) with --admin-on-color dark ink in both
themes, including its quality notices. Its annual/YTD secured-contract definition
is retained, independently of Analytics receipt-based income. Exact accessible
names, static definitions, arrows/percentage badges and warning states remain.

The fixed header now sits 16px from the top/right/sidebar on desktop and 8px from
the viewport edges on mobile. A 20px rounded outer frame surrounds a softly tinted
surface with a 4px semantic card border. Existing account controls and the
collapsed/closed-drawer page indicator retain their behavior. A separate background
pseudo-element applies the optional 94% tint and 16px blur, keeping mobile fixed
popovers relative to the viewport. The fallback surface is opaque. Main-content
top spacing is 110px desktop/94px mobile, and viewport scroll clearance is
102px/86px. The collapsed header moves left with the rail while its right-side
controls remain fixed. Popovers and mobile navigation start below the inset bar.
Existing reduced-motion guards cover the finite resize transition.

Browser checks: actual 1280px desktop and 320×568 layouts were inspected. The
expanded desktop header measured x296/y16/height70; collapsed x96. Mobile measured
x8/y8/height62. Services & Packages fit on two readable mobile lines. Revenue
computed as rgb(255,225,175) with rgb(33,22,16) text. All four mobile cards were
288px wide with equal 286px client/scroll widths, and document width stayed 320px.
The purpose sentence fit its 288px column. Profile/notification keyboard opening,
visible Tab focus, Escape return and profile-link hit testing passed. Mobile
profile and notification panels started at y78 and stayed within the viewport.
The 280px drawer started at y78, retained the 48px logo, made main/header inert,
wrapped Tab from Settings to Close sidebar and restored focus on Escape. The native
category dialog stayed modal above the header at desktop and 288px mobile width;
Escape restored its opener without saving. While Settings scrolled 648px, header
y16 and bell y29 remained fixed, with the background blur inspected visually.
Loading and zero-data layouts were observed; real records/preferences were not saved.

Dark appearance was exercised through a temporary local AdminShell theme override
to avoid another memory-heavy preview server or a saved preference change. The
original file was restored byte-for-byte before final validation (matching SHA256
D29E61A3B2299702E1658E603A164D0B7517B8390450002E3EB1A9835E2C707B). This verified
dark Dashboard/header/drawer appearance, not the persistent theme-save workflow.
The restored light Dashboard was checked with all four final labels, no alerts,
expanded sidebar and closed menus. Temporary browser tabs/viewport overrides were
cleaned up. A disconnected browser session was recovered through the supported
browser inventory; no application server was restarted for these checks.

Evidence: C:/Users/jerom/.codex/visualizations/2026/11/21/01a1e7c9-e34b-7a63-9beb-e82e9a11736e/
admin-inset-dashboard-desktop-light.jpg, admin-inset-dashboard-mobile-light.jpg,
admin-inset-dashboard-desktop-dark.jpg, admin-inset-dashboard-mobile-dark.jpg and
admin-inset-scrolled-dark.jpg. The final light desktop image uses the exact final
labels and supersedes the earlier Sales/revenue wording.

Validation: npm run format passed, followed by the complete unchanged npm run verify
gate (exit 0): formatting, 49 palette/semantic contrast checks, client boundaries
across 731 files, architecture/filesystem hygiene, TypeScript, all 28 application
tests (7 chatbot, 15 admin, 6 developer), zero-warning ESLint and the isolated
production build. Logs: outputs/admin-inset-format.log and
outputs/admin-inset-verify-serial.log. The first full run failed during parallel
PGlite database startup with Array buffer allocation failed, before the affected
assertions. The successful retry used a 768 MB Node heap and one-core affinity on
the gate parent only, serializing Node's default test workers. Its original affinity
was restored afterward; unrelated applications were not stopped or modified. Build
page generation still used Next's configured workers. No scripts, checks, assertions
or lint/type/contrast rules were weakened. A scratch TypeScript backup was renamed
to plain text after the type checker picked it up. Generated admin-preview type
metadata was removed afterward without replacing unrelated configuration.

Post-cleanup npm run format:check and npm run typecheck passed (exit 0; log:
outputs/admin-inset-final-checks.log). tsconfig.json and next-env.d.ts match their
pre-build snapshots. The completed scope, evidence, actual checks and review limits
were sent to the existing Admin panel developer chat. This is a verified handoff,
not a completed independent peer review. The Client panel developer was notified
that the gate finished; its separate chatbot source work was preserved.

Limits: native 200% text scaling/400% zoom, runtime reduced-motion emulation, a
browser without backdrop-filter, assistive technologies/real devices, and populated
or missing-history/error variants were not manually re-exercised in this change.
No universal accessibility conformance or independent peer-review claim is made.

## 20 November 2026 — Compact Dashboard cards from the user's reference

User task: replace the tall colored Dashboard summary layout with the attached
four-card reference. This supersedes the previous summary-card presentation, while
retaining the approved sales, pending inquiry and booking definitions. Admin panel
developer confirmed no overlapping work and assigned Design Checker ownership of
DashboardKpis.tsx, DashboardKpis.module.css and related documentation before edits.

Scope: components/admin/DashboardKpis.tsx and DashboardKpis.module.css;
docs/admin-panel.md, dashboard-kpi-contract.md and this entry. The fixed header,
sidebar, charts, workflows, services, aggregate logic and other panels are retained.
Shared tokens and palettes were reused without changes. No new dependencies or
styling-only tests were added.

Presentation: four neutral cards with thin, softly blended borders and no shadow,
14px muted labels, 24px semibold Inter totals, compact arrow/percentage pills and
short right-aligned signed comparisons. The separate visible section heading,
colored fills, serif totals, dividers and long inline descriptions are removed.
The region retains its accessible heading. Exact values, monetary changes and
scope remain in card names. The native Comparison details disclosure also shows
dates and timestamps, with 14px wrapping text. Incomplete-history
warnings remain visible on affected cards. Existing success colors indicate rising
sales/bookings or fewer unresolved inquiries; other trends use neutral pills.
Words, arrows and signed values preserve meaning independently of color. Evening
Gala uses its semantic dark card and text roles, with existing dark success tokens.
No animation was added.

Browser verification: actual 1280px desktop, 900px intermediate layout and 320×568
mobile were checked using fictional records in the disposable in-memory preview.
The populated cards were approximately 120.4px tall; four columns became two at
900px and one at 320px. The 320px document and 288px cards had no horizontal
overflow. Light and dark renderings retained readable labels, totals, badges and
comparisons. The PHP20.722M fixture displayed PHP20.7M and +PHP5.7M / 38.1%; its
exact PHP20,722,000 total and PHP5,722,000 change were verified in the expanded
mobile disclosure and accessible name. All cards and the disclosure were reached
by Tab with visible focus in both themes. Enter opened the disclosure and followed
Pending inquiries to Inquiries. The fixed header remained above scrolled content.
Loading and live zero-data labels were checked. Stopping only the disposable
server and pressing Refresh produced an alert, retained the successful summary
and enabled retry. Sample theme settings were saved only in the fictional preview;
no live records or preferences were changed. Temporary tabs and viewport overrides
were cleaned up and the preview was stopped.

Evidence: C:/Users/jerom/.codex/visualizations/2026/11/20/01a1e7c9-e34b-7a63-9beb-e82e9a11736e/
dashboard-reference-desktop-light.jpg, dashboard-reference-desktop-dark.jpg,
dashboard-reference-mobile-light.jpg, dashboard-reference-mobile-dark.jpg,
dashboard-reference-details-mobile.jpg, dashboard-reference-live-zero.jpg and
dashboard-reference-refresh-error.jpg. The details image was replaced with a
settled capture showing the exact values after scrolling.

Targeted TypeScript and all 49 design foundation checks passed. The reused success
badge text pairs have calculated opaque contrast ratios of 6.44:1 in light mode
and 9.51:1 in dark mode. npm run format and full npm run verify passed with exit
code 0: formatting, 49 design foundation checks, client boundaries/hygiene, strict
TypeScript, all 28 tests (7 chatbot / 15 admin / 6 developer), zero-warning lint and
the optimized production build. Log: outputs/dashboard-reference-verify.log. No
application source changed after the full gate. Only generated preview type paths
were restored, preserving unrelated TypeScript configuration.

After cleanup, repository format:check and typecheck passed with exit code 0
(outputs/dashboard-reference-final-checks.log). Admin panel developer received the
verified scope, definition-preservation notes, screenshots, checks and limits, and
was handed back source ownership. This notice does not constitute independent
peer review or deployment.

Limits: native 200% text scaling/400% zoom, runtime reduced-motion emulation,
assistive technologies, real devices and populated incomplete-history/new-baseline
browser variants remain unverified. Existing aggregate tests cover empty data and
history gaps; source guards preserve the corresponding UI warnings. No universal
accessibility or independent peer-review claim is made.

## 20 November 2026 — Dashboard business overview and numeric trajectories

User task: replace Awaiting review, Upcoming reservations, Cash received and
Flagged requests with Total sales, Pending inquiries, Upcoming bookings and Total
bookings, each with business direction and numeric change. The user explicitly
selected secured contract value for sales, then clarified current-year accumulated
sales and inquiries not yet secured/settled. Design Checker coordinated ownership
with Admin panel developer before editing; that owner handed over this Dashboard
scope and retained unrelated admin work. Shared foundations and other panels did
not change.

Scope: components/admin/AdminWorkspace.tsx, DashboardKpis.tsx,
DashboardKpis.module.css and types.ts; lib/admin/service.ts,
dashboard-kpis.ts, dashboard-kpi-types.ts and dashboard.test.ts;
docs/admin-panel.md, dashboard-kpi-contract.md and this entry. Query logic is
server-only, presentation is extracted into one feature component, and public API
boundaries, schema, booking/payment workflows and Analytics cash reports remain
unchanged. Existing unrelated local work is preserved.

Annual sales use current confirmed/completed contract values by first recorded
confirmation, compared with the preceding equal-elapsed YTD period in Manila.
Pending is the current unresolved inquiry count excluding closed/spam and verified
secured links. Its trend compares currently unresolved YTD intake cohorts, labelled
as workload. Upcoming includes all future confirmed starts, with next-30-day versus
previous-30-day booked-date activity. Total bookings is all-time secured count, with
newly secured YTD comparison. Absolute changes, percentages, arrows and words make
direction readable without color. Missing dates suppress annual totals/comparisons;
missing origin tracking makes pending an explicit upper bound. No guessed dates or
identity matching are used. See dashboard-kpi-contract.md for the complete contract.

Design: retained Inter/Playfair, oak/peach/taupe/rose and semantic tokens. Secondary
text is at least 14px. Large amounts include compact and exact PHP values, with
natural group breaks. Shared subgrid rows align labels, values, scope and comparison
sections; layout becomes two columns below 1150px and one below 780px. A native
keyboard disclosure explains dates and definitions. All four cards remain links
with exact accessible names. A sampled contrast inheritance issue was corrected
by explicitly applying dark on-color ink to descriptions. No motion was added.

Browser verification: actual 1280px desktop and 320×568 layouts were inspected in
light and dark using a disposable in-memory database and fictional records.
Populated sample annual sales PHP 20,722,000 versus PHP 15,000,000 rendered
+PHP 5,722,000 / 38.1%; pending 3 with +1 unresolved; upcoming 2 and total bookings
5 each showed their distinct −1 / 33.3% activity comparisons. Desktop card heights
and comparison tops matched. Mobile document width was 320px; each card was 288px
wide with no internal horizontal overflow and 14px minimum supporting text.
Tab reached all four cards and the disclosure; focus outlines were visible in
both themes. Enter opened the disclosure and activated Upcoming bookings, which
reached Venue calendar. Loading was observed. Live zero data showed 0/0% without
false growth. Stopping only the disposable server and pressing Refresh produced
an alert, kept the last successful overview and enabled retry. The temporary
viewport and tabs were cleaned up. Only fictional preview settings were saved to
exercise dark mode; no live business records or preferences were changed.

Evidence: C:/Users/jerom/.codex/visualizations/2026/11/20/01a1e7c9-e34b-7a63-9beb-e82e9a11736e/
dashboard-kpis-desktop-light.jpg, dashboard-kpis-mobile-light.jpg,
dashboard-kpis-desktop-dark.jpg, dashboard-kpis-mobile-dark.jpg,
dashboard-kpis-live-zero.jpg and dashboard-kpis-refresh-error.jpg.

Isolated full-schema aggregate assertions passed for empty data, Manila year
boundaries, duplicate confirmations, declined comparisons, future records,
closed/spam inquiries, cancelled/requested bookings, verified inquiry attribution,
and missing confirmation/origin history. Targeted TypeScript and 49 foundation
design checks also passed. Full npm run format and npm run verify completed with
exit code 0: formatting, 49 design checks, client boundaries, project hygiene,
strict TypeScript, all 28 tests (7 chatbot / 15 admin / 6 developer), zero-warning
ESLint and optimized production build. Log: outputs/dashboard-kpis-verify.log.
The disposable preview was stopped and only its generated type paths were
restored; unrelated TypeScript configuration was preserved.

Final repository format:check and typecheck both passed with exit code 0 after
that cleanup (outputs/dashboard-kpis-final-checks.log). No application source
changed after the full gate. Admin panel developer received the verified
implementation handoff, evidence paths, definitions and review limits. Sending
that handoff is coordination, not independent peer review or deployment.

Limits: actual 200% text scaling/400% native zoom, runtime reduced-motion emulation,
screen readers, real devices and missing-history/zero-baseline populated browser
fixtures were not manually exercised. The new component has no animation; existing
motion guards remain. Aggregate tests do not establish historical accounting
snapshots or universal accessibility conformance. The handoff distinguishes these
completed checks from remaining evaluation work.

## 20 November 2026 — Admin sidebar and background palette enhancement

User task: implement an enhancement between the sidebar and the admin background by adjusting their color palette to make them different and have a clear distinction from each other.

Affected files: `styles/tokens.css`, `components/admin/admin.module.css`, `scripts/check-design-system.mjs`, `docs/admin-panel.md`, and `docs/design-change-log.md`.

Implementation:

- Updated the light `--admin-surface-sidebar` token to use Pale Oak (`var(--palette-admin-oak)`, `#E3CAA5`), giving the sidebar a distinct, warm, and natural surface that clearly separates from the `#F5EFE1` canvas background (contrast ratio 1.38:1 in luminance, with distinct warm golden-oak saturation versus pale canvas).
- Updated dark mode `--admin-surface-sidebar` to use the warm charcoal card surface (`var(--palette-admin-night-card)`, `#302622`) over the `--palette-admin-night` (`#211916`) canvas, maintaining surface separation in both themes.
- Updated `--sidebar-selected` in `components/admin/admin.module.css` to use `var(--admin-surface-page)` so the active nav item smoothly merges into the canvas with concave inverse curves (`.active::before`, `.active::after`), seamlessly connecting the active navigation destination with the workspace surface.
- Added explicit sidebar text contrast checks in `scripts/check-design-system.mjs` for `--admin-ink` (11.17:1 in light, 13.14:1 in dark) and `--admin-muted` (4.60:1 in light, 8.62:1 in dark) on `--admin-surface-sidebar`, expanding verified contrast checks from 45 to 49.
- Preserved existing layout geometry, 80px rail collapsing, responsive mobile drawer, keyboard accessibility, 44px touch targets, and all business workflows.

Validation:

- `npm run format:check` passed.
- `npm run check:design` passed all 49 contrast checks with zero new design exceptions.
- `npm run check:client-boundary` passed across 595 files.
- `npm run check:hygiene` passed.
- `npm run typecheck` passed with 0 errors.
- `npm run test:admin` passed all 15 tests.
- `npm run lint` passed with 0 warnings.
- Production build verified.

Review limits: Real assistive devices, actual 200% text scaling / 400% browser zoom, and live client database operations remain separate review obligations. The enhancement focuses on the surface palette distinction between the sidebar and admin background.

## 19 November 2026 — All-panel design coordination and admin color audit

User tasks: check the admin color combination and make design coordination mandatory with the existing admin, client, receptionist, and developer work chats after panel updates or enhancements.

Admin color review: the approved warm palette is cohesive. The existing 45 design checks passed. Sampled rendered text in light Settings/Booking and the unsaved dark Settings preview passed the applicable text thresholds. The light theme was restored, no settings were saved, and the review ended on Dashboard. Main ink/page contrast is 15.43:1; primary label/fill 13.14:1; ink/taupe 5.66:1; ink/rose 4.80:1. Muted text on oak is 4.60:1 and should not be faded further.

Open findings: the booking search placeholder uses 50% ink over white, approximately 3.39:1, below the 4.5:1 normal-text target. An explicit muted placeholder color at full opacity is recommended. The taupe border is 3.13:1 against white but 2.73:1 against the cream page around filter/date fields; control boundaries need stronger contrast against their actual adjacent surfaces. Keep the approved taupe fill and consider a separate darker control-border role. Decorative boundaries are not automatically subject to the same requirement. The review did not change application colors or fix these findings; they were sent to the administrator work chat as recommendations.

Coordination: all four existing work chats received the user's standing-rule notice. AGENTS.md now records their verified titles/IDs, source-ownership notices before shared edits, and verified handoffs after affected-panel updates. The design standard and PR checklist match this process. Approved panel-specific palettes and unrelated active implementation work must be preserved. The administrator chat's separately authorized chart work is outside this documentation change.

Validation and limits: the color gate passed; only the sampled screens/states were visually reviewed. This is not an exhaustive rendered-contrast, screen-reader, zoom, real-device, or populated-business-state audit. Focused documentation formatting and diff checks passed. The full `npm run verify` attempt stopped at formatting findings in `lib/admin/dashboard.ts` and `lib/admin/service.ts`, under the administrator chat's active chart implementation. Its owner was notified, those source files were left under its ownership, and no current full-suite pass is claimed. Evidence: `C:/Users/jerom/.codex/visualizations/2026/11/17/01a1e7c9-e34b-7a63-9beb-e82e9a11736e/admin-color-review-2026-11-19.jpg`.

## 17 November 2026 — Shared foundations and mandatory quality gates

User task: make the current system and all future enhancements visually consistent, accessible, and maintainable; coordinate changes with admin panel dev.

Implemented:

- Shared semantic palette, self-hosted licensed fonts, type scale, spacing, motion, focus, and responsive foundations across public/admin/developer styling.
- Readable homepage content on initial render; native modal public navigation and gallery viewer; pause controls for automatic heroes/video; reduced-motion fallbacks; readable non-animated statistics.
- Persistent contact labels, native selects, and validation messages that remain until corrected.
- Consistent source formatting, accessibility lint, a no-new-style-exceptions check, contrast token checks, CI workflow, review template, and governing repository instructions.
- Preservation of unrelated local work and preview artifacts. Local ignored screenshots no longer incorrectly fail repository hygiene.

Validation results are recorded after execution below. Styling literals were migrated into the approved palette; `design-exceptions.json` is now restricted to browser metadata and the independent root-error fallback. Small pixel/rem text declarations are rejected. Complete rendered-contrast, screen-reader, zoom, and authenticated-workflow evaluation remains a separate review obligation; the implementation is not a WCAG/ISO certification.

Coordination: initial notice acknowledged by admin panel dev (`01a1b015-4221-74e3-9436-578e8066c855`); verified implementation handoff sent after checks, including ongoing requirements and review limits.

Verified results:

- `npm run verify` passed: formatting, design, public boundary, hygiene, strict types, all 10 admin and 6 developer tests, zero-warning lint, and production build.
- After the last carousel refinement, formatting, focused lint, all 21 palette/semantic contrast checks, and the production build passed again. The standalone error reference color was subsequently aligned to the readable muted palette and rechecked by the design gate.
- Negative probes confirmed the design gate rejects an additional RGBA shadow literal and `text-[0.7rem]`. Temporary probe files were removed.
- Browser review: public About/Contact and the disposable admin dashboard; 320px public/admin layouts had no horizontal page overflow. Contact controls rendered at 16px. Verified visible labels, persistent validation errors, native selects, carousel pause/resume, navigation Tab/Shift+Tab containment, Escape, and trigger focus restoration. The mobile admin toggle measured 44px wide at x=16px.
- The disposable admin preview used only a temporary test database and fixture account; its server was stopped and added preview type paths removed. Existing user preview files were preserved.
- Evidence: `C:/Users/jerom/.codex/visualizations/2026/11/17/01a1e7c9-e34b-7a63-9beb-e82e9a11736e/design-review.jpg`.

Review limits: no exhaustive screen-reader, real-device, 200% text-size/400% zoom, live reduced-motion emulation, all-theme, or authenticated developer-workflow review was performed. Selected opaque color pairs were tested; gradients, photographs, blended surfaces, and every component state still require contextual review. Branch protection must be configured by the repository owner to make the included CI job mandatory for merging. These limits do not exempt future changes from the documented process.

## 17 November 2026 — Public visitor chatbot

User task: serve as the chatbot co-developer and make it function for its purpose. The user confirmed a public website assistant for visitor questions, authorizing this new feature after the legacy Smart Assistant was removed.

Affected screens/files: public-page Ask Zion launcher and dialog (`app/layout.tsx`, `components/chatbot/`); public chatbot endpoint and request/retrieval/source modules (`app/api/client/chatbot/`, `lib/chatbot/`, `services/chatbot/`); shared public FAQ data and FAQ page (`config/public-faqs.ts`, `app/faq/`); shared visiting hours and Contact rendering (`config/brand.ts`, `config/chatbot.ts`, `app/contact/page.tsx`); isolated preview output configuration and script (`next.config.ts`, `scripts/preview-chatbot.mjs`); test command and documentation (`package.json`, `README.md`, `docs/architecture.md`, `docs/developer-panel.md`, `docs/chatbot.md`). Existing unrelated local work was preserved. No token palette or legacy-exception inventory was changed.

Implemented: exact published source excerpts and citations, bounded previous-question context, conservative matching, staff contact for unsupported/live operational questions, in-memory chat/clear, persistent failures and preserved input for retry, request limits and same-origin validation, maintenance/visibility guards, and published FAQ/package snapshot isolation. Public FAQs now use the same published version as their chatbot citation, with the original static FAQ fallback only before managed FAQ records exist. Visiting-hour text is shared with Contact. UTC scheduling avoids early publication when the database session uses Manila time. Native dialog behavior includes initial focus, keyboard containment, Escape, restored launcher focus, and a sticky close header. The launcher is disabled until hydration makes its handlers ready.

Checked in an isolated in-memory PostgreSQL preview with demonstration package data and outbound integrations disabled:

- Seven chatbot tests passed, covering common questions, exact evidence, follow-up prices, refusal/handoff, bounded requests, process budget, published versus draft data, future/expired/hidden FAQs, hidden packages/categories, settings, and safe failure responses.
- Headless installed Chrome review passed on desktop and at 320 CSS px in light/dark themes, with no horizontal page or dialog overflow. Native modal/background inertness, Tab/Shift+Tab wrapping, Escape, trigger focus restoration, and visible input focus were checked.
- Success, empty-chat, empty/invalid input, unknown-answer, staff handoff, loading, disabled controls, simulated HTTP 503, simulated offline failure, retained input, and successful retry were checked through the UI. The public launcher was absent from admin/developer routes.
- 200% root text-size review preserved horizontal reflow and reachable controls; 320 CSS px provides the layout width used for 400% reflow assessment on a 1280px desktop. Reduced-motion preference was emulated and the chatbot introduces no animated effects.
- Screenshots are in `C:/Users/jerom/.codex/visualizations/2026/11/17/01a1e870-2dee-7d41-a2bf-e588153feaff/`: `chatbot-desktop-light.png`, `chatbot-desktop-dark.png`, `chatbot-mobile-light.png`, `chatbot-mobile-dark.png`, and `chatbot-text-200.png`.
- Read-only readiness check against the currently configured database: maintenance is off, FAQ/package visibility is on, and eligible sources total six FAQ answers, 25 policy/terms sections, two venue sources, one contact source, and **zero published package snapshots**. Package-specific prices therefore require approved catalog publication; the demonstration preview price was never written to the real database. Public site brochures were not transcribed into unverified structured prices.

Full quality gate: `npm run format` and `npm run verify` passed, including formatting, all 45 contrast/token checks, boundary and hygiene checks, strict TypeScript, all 23 chatbot/admin/developer tests, zero-warning lint, and the optimized production build with `/api/client/chatbot`. The deliberate database-failure test logs its expected fixture error and passes. The disposable preview was stopped and its generated TypeScript include entries were removed.

Coordination: notice was sent to the existing admin panel dev chat before shared integration edits; the verified implementation handoff was sent to `01a1b015-4221-74e3-9436-578e8066c855`, including affected files, shared rules, results, the empty published package catalog, and remaining review/production limits.

Limits: native browser 400% zoom, real mobile/virtual-keyboard behavior, screen-reader announcement quality, representative visitor evaluation, deployed proxy/origin behavior, and production load were not manually verified. The chatbot is an extractive first version with limited synonyms and previous-question context; it does not use a generative model, live staff connection, booking calendar, or payment processor. Business owners must review published source accuracy and contradictions. The 120/minute budget is per process and needs a shared ingress control in scaled production. No production deployment or real venue database migration was performed. See `docs/chatbot.md` for the operational/source contract.

## 17 November 2026 — Client media overlay cleanup

User task: remove the visible playback wording, including "Video paused", and the pause/play icons from the client frontend.

Affected files: `components/client/AutoplayVenueVideo.tsx`, `components/client/CinematicHeroBackground.tsx`, `components/client/SubpageHero.tsx`, and the new client-local `MediaPlaybackControl.tsx` / `MediaPlaybackControl.module.css`. Affected screens: the homepage hero and venue videos, and public page-header slideshows.

Implemented:

- Removed persistent playback labels, paused-video messages, and slideshow pause/play icons. Slide navigation dots remain available.
- Reused one text-only playback control that is visually hidden until focused. Keyboard and screen-reader users retain playback controls; normal pointer/touch viewing has no persistent playback overlay, as requested.
- Preserved existing autoplay, explicit pause state, hidden-tab handling, and reduced-motion behavior. Shared tokens, primitives, administrator screens, and backend workflows were not edited for this change.

Verified results:

- `npm run format` and `npm run verify` passed, including formatting, 21 contrast token checks, architecture/boundary checks, strict types, all 10 admin and 6 developer tests, zero-warning lint, and the production build. The build used the existing isolated output setting to preserve the running development server.
- Browser review covered Home and About at desktop and 320px widths, with no horizontal page overflow. Unfocused playback controls were clipped to 1px, with no playback icons. Screenshots confirmed that playback wording and icons do not appear during ordinary viewing.
- Tab navigation revealed the text controls and their focus indicators. Enter paused and resumed the homepage background video; Enter paused a venue video. Focusing the slideshow control paused rotation. The normal slideshow and slide dots remained visible.
- Evidence: `C:/Users/jerom/.codex/visualizations/2026/11/17/01a1e86c-a06e-7563-ba02-c4eef00d1662/client-playback-overlays-removed.jpg` and `client-mobile-media.jpg` in the same directory.

Review limits: checks used the default light theme and a desktop browser. Real devices, full screen-reader evaluation, 200% text scaling, actual 400% zoom, alternate themes, live reduced-motion emulation, blocked-autoplay fallback, and every public route were not manually tested. Playback text intentionally appears while its control has keyboard focus. This is not a complete accessibility conformance evaluation.

Coordination: the initial scope notice and the verification handoff were sent to admin panel dev (`01a1b015-4221-74e3-9436-578e8066c855`), including affected files, results, and review limits.

## 17 November 2026 — Admin warm palette and balanced color distribution

User task: apply Ivory Mist, Pale Oak, Soft Peach, Dusty Taupe, and Dusty Rose throughout the admin panel, using the supplied dashboard image as a reference for balanced color distribution.

Affected: shared token definitions (admin-scoped roles only), admin shell theme scope, the admin CSS Module, the design contrast gate, and admin documentation. The transparent header/sidebar, existing contents, menu order, typography foundations, controls, and operational workflows are retained.

Implementation: ivory canvas and light content surfaces; oak/peach/taupe/rose summary cards; coordinated form, table, calendar, catalog, profile, notification, modal, and status colors; warm charcoal dark mode. Dark text on the exact taupe/rose swatches provides readable labels. The gate adds 24 admin light/dark contrast checks to the existing 21 checks without expanding the runtime exception inventory.

Browser review: all primary admin destinations plus Profile and both Settings sections were opened at desktop and 320px in the light theme, with no horizontal document overflow. Dark preview checks covered the dashboard, main settings, calendar, list pages, catalog, notification panel, collapsed sidebar, and a 320px dashboard/dialog. Exact rendered summary swatches were confirmed in both themes. The dark skip link retains readable card/ink roles. Keyboard focus revealed the compact sidebar toggle and Enter expanded it. The isolated test database covered sign-in/loading, empty catalog, saved category feedback, duplicate-slug error feedback, and editor focus/Escape. No live business records or saved appearance/security settings were changed. The temporary preview was stopped after review.

Review limits: actual 200% text scaling / 400% browser zoom, live reduced-motion emulation, screen-reader evaluation, real devices, every populated business state, and every blended-surface contrast pair remain unverified. Existing reduced-motion CSS remains in place; this update adds no motion. Catalog dialog focus return to its opener was not reliable in the browser review; full dialog Tab containment and focus restoration need separate interaction remediation. Those workflows were not changed by this color-only task.

Verification: `npm run format` and `npm run verify` passed, including 45 palette/semantic contrast checks, public/architecture/hygiene checks, strict types, all 7 chatbot / 10 admin / 6 developer tests, zero-warning lint, and the optimized production build. The build used the existing isolated admin output setting to preserve the development server. Admin scrollbars now use taupe rather than inheriting the public gold thumb. The temporary generated type paths were removed after verification; the final format check and type check also passed. A newly added, ignored chatbot-readiness scratch script needed its environment assignment expressed with Object.assign for the strict Node types; its behavior and all application workflows were retained. Evidence: `outputs/admin-warm-palette-dashboard.jpg`, `outputs/admin-warm-palette-mobile.jpg`, and `outputs/admin-warm-palette-dark.jpg`.

Coordination: this is the admin panel dev chat named in AGENTS.md. Its shared-foundation notice and review handoff are recorded here and in this entry; no other chat was created or messaged.

## 19 November 2026 — Admin background refinement

User task: change the admin background shown in the supplied dashboard screenshot to #F5EFE1.

Affected files: styles/tokens.css and docs/admin-panel.md. Added an admin canvas token and connected the existing light page-surface role to it. The transparent header and sidebar share that canvas. The original ivory swatch and dark canvas retain their existing roles.

Verification: `npm run format` and `npm run verify` passed, including 45 contrast checks, strict types, all existing tests, zero-warning lint, and the production build. The existing isolated build output preserved the running development server.

Browser review: the light dashboard renders `rgb(245, 239, 225)` (#F5EFE1); the header and sidebar remain transparent over it. Desktop and 320px dashboard layouts showed no horizontal page overflow. Keyboard navigation revealed the sidebar toggle's visible focus indicator. The 320px Settings dark preview retained its existing `rgb(33, 25, 22)` canvas; previewing Light Mode restored the new light canvas. No settings were saved. Evidence: `outputs/admin-canvas-f5efe1.jpg`.

Review limits: actual 200% text scaling / 400% zoom, live reduced-motion emulation, screen-reader evaluation, real devices, and full populated/error/success business workflows were not retested for this surface-color change. The existing empty dashboard and theme preview were reviewed. Shared-foundation scope and results are recorded in this admin panel dev chat.

## 19 November 2026 — Restore the separate sidebar color

User task: restore the sidebar to its previous color while keeping the new admin background.

Affected files: styles/tokens.css, components/admin/admin.module.css, and docs/admin-panel.md. Added a semantic sidebar surface role using the existing #FFFBE9 ivory swatch in light mode and the existing warm charcoal in dark mode. The sidebar consumes that role in both expanded and compact states. The main light page canvas remains #F5EFE1.

Verification: `npm run format` and `npm run verify` passed, including 45 contrast checks, strict types, all 7 chatbot / 10 admin / 6 developer tests, zero-warning lint, and the optimized production build. The existing isolated build output preserved the development server.

Browser review: the expanded and 80px compact sidebar render `rgb(255, 251, 233)` (#FFFBE9), while the main canvas remains `rgb(245, 239, 225)` (#F5EFE1). The top header remains transparent. At 320px, the open sidebar retains the ivory color with no horizontal page overflow. Keyboard focus revealed the compact toggle; Enter expanded it. Escape closed the mobile menu and restored focus to its toggle. The dark Settings preview retained the existing warm charcoal sidebar and canvas. No settings were saved. Evidence: `outputs/admin-sidebar-restored-ivory.jpg`.

Review limits: actual 200% text scaling / 400% zoom, live reduced-motion emulation, screen-reader evaluation, real devices, and full populated/error/success business workflows were not retested for this sidebar surface change. Existing empty dashboard and theme-preview states were reviewed. Shared-foundation scope and verification handoff are recorded in this admin panel dev chat.

## 19 November 2026 — Dashboard charts with depth

User task: add dashboard pie, bar, and related charts with a 3D appearance using the supplied references. The user also authorized ongoing coordination with Design Checker after every admin update or enhancement.

Scope: dedicated DashboardCharts component/CSS; dashboard aggregate, shared response types and chart geometry; dashboard integration; aggregate/geometry tests and admin test command; admin documentation. The admin-specific standing coordination rule was recorded in AGENTS.md, then Design Checker extended the wider panel coordination guidance under its own source ownership. No palette tokens, business workflows, live saved settings, or real venue records were changed.

Implementation: grouped monthly booking/inquiry bars; an all-time current-reservation donut; a monthly non-voided cash area trend; 6/12-month selector; exact-value tables; labelled empty states. Extrusion and shading provide static depth. Queries return twelve Manila calendar-month buckets, use explicit UTC-offset bounds to avoid database-session timezone errors, exclude future-dated activity/receipts, and reject unsafe cash totals. The existing all-time cash card retains its separate scope.

Verification: `npm run format` and `npm run verify` passed, including 45 design contrast checks, boundaries/hygiene, strict types, 7 chatbot / 12 admin / 6 developer tests, zero-warning lint, and the optimized production build. New tests cover Manila boundaries with a Manila-configured database session, zero-filled months, current reservation counts, future-dated activity, voided receipts, privacy of aggregate values, and empty/single-slice/large-value chart geometry. The isolated build output preserved the running development server.

Browser review: desktop and 320px chart layouts in light/dark themes; the 6/12-month control; keyboard disclosure toggling and visible focus; readable data tables; populated test figures and live empty states. The corrected tables wrap inside the cards, with all three expanded 12-month tables fitting the 320px page without horizontal overflow. Compact month labels stay on one line. Stopping the temporary preview and refreshing produced an announced fetch error. The authenticated live dashboard currently has no chart activity; no demonstration records were inserted into it. Populated screenshots use an in-memory test database only, now stopped. Theme saves occurred only in that disposable preview.

Evidence: `outputs/dashboard-charts-populated-preview.jpg`, `outputs/dashboard-cash-chart-preview.jpg`, and `outputs/dashboard-charts-dark.jpg` show temporary test figures. `outputs/dashboard-charts-live-empty.jpg` and `outputs/dashboard-charts-mobile.jpg` show the live zero-data state.

Review limits: actual 200% text scaling / 400% browser zoom, live reduced-motion emulation, screen readers, real devices/virtual keyboards, recovery after an outage, and every populated workflow were not manually verified. The charts add no automatic movement or chart animation. The earlier booking placeholder/control-border audit findings and catalog dialog focus-return issue remain outside this chart task. The completed chart handoff was sent to Design Checker (01a1e7c9-e34b-7a63-9beb-e82e9a11736e), including source scope, verified results, screenshots, and review limits. An implementation notice and source ownership agreement were exchanged earlier. Design Checker completed its independent read-only review with no blocking findings. It independently checked source/evidence, 45 design checks, live period switching, keyboard disclosures/focus, and 320px reflow. Its populated/dark review relied on the isolated fixture screenshots; the broader review limits above still apply. One non-blocking finding requested an explicit all-time subtitle.

## 19 November 2026 — Chart scope clarification after review

Applied Design Checker's scoped P3 recommendation in components/admin/DashboardCharts.tsx: the visible reservation subtitle now reads "All-time · current reservation status". Monthly filtering and all aggregate behavior are unchanged. This clarifies the existing donut scope next to the 6/12-month control.

Follow-up verification: npm run format and npm run verify passed (45 design checks; 7 chatbot / 12 admin / 6 developer tests; strict types; zero-warning lint; production build). The all-time subtitle was visible with the 12-month selection and at 320px with no page overflow. The default six-month view and viewport were restored. This copy-only follow-up used the existing light live zero-data view; the broader accessibility/theme review limits above remain. Evidence: outputs/dashboard-chart-scope-clarified.jpg. The resolution and completed verification were sent to Design Checker.

## 19 November 2026 — Business analytics and period reports

User task: add overall income, pending balances, a clear business trajectory, inquiry-to-solid-booking conversion, and booking/event reports for weeks, months, quarters, and years, with animated 3D-style charts. The user explicitly selected income and confirmed bookings as the comparison basis and required ongoing Design Checker coordination.

Affected scope: components/admin/AnalyticsOverview.tsx and its CSS Module, AnalyticsCharts.tsx, ChartPrimitives.tsx, DashboardCharts.tsx, AdminWorkspace.tsx, AdminOverviewSections.tsx, Forms.tsx and types.ts; lib/admin/analytics.ts, analytics-types.ts, analytics-period.ts, analytics-math.ts and analytics-export.ts; the admin service, analytics and workflow integration tests; the admin test command and reporting documentation. No shared palette/font tokens, public UI, schema migration, authentication policy, or booking confirmation/payment safeguards were changed by this analytics enhancement. Existing all-time reservation and event-type summaries remain below the new reports. Dashboard drawing/disclosure primitives are reused; its charts retain static depth.

Implemented: Manila calendar period/date controls; explicit selected and comparison ranges; equivalent elapsed comparisons for current periods; income/booking trajectory states with zero-baseline and missing-history handling; selected cash income and all-time cash totals; current secured balances, collection progress, past-event unpaid balances, approved prospective request value and overpayment flags; first-confirmation counts, secured event dates, completed/upcoming events and distinct inquiry cohort outcomes. Cash excludes voided and future receipts. Conversion uses verified source inquiry ids persisted in existing CREATE audit metadata, including known direct requests; names/emails/editable notes never establish lineage. Historical tracking gaps produce unavailable rates rather than invented conversions. Balances and inquiry outcomes are clearly current snapshots, including in historical reports. Expenses are not recorded, so no profit/loss is claimed.

Visuals and interactions: the approved ivory/oak/peach/taupe/rose palette, Inter/Playfair typography and shared geometry/motion tokens; extruded area, donut and bar charts; exact-value native disclosure tables; aggregate-only UTF-8 CSV with PHP units, dates, quality notes and spreadsheet text-cell escaping. Entry/period-change and hover depth effects are finite (320ms, one iteration), with static essential content and both JavaScript/CSS reduced-motion guards. Period navigation retains keyboard focus while a report refreshes. Exports are disabled while updating or after an update failure; the last successful report remains explicitly dated and labelled on failure.

Automated checks: npm run format completed; the full npm run verify passed formatting, all 45 design foundation checks, architecture/public boundaries and hygiene, strict types, all 7 chatbot / 15 admin / 6 developer tests, and zero-warning lint. The optimized production build also completed successfully on 19 November. New isolated tests cover Manila/weekly/monthly/quarterly/yearly boundaries, leap/short-prior months, single-bucket periods, elapsed comparisons, trajectory states, no prior activity, voided/future receipts, balance clamping/overpayments, deduplicated confirmation events and inquiry conversion, untracked origins/undated confirmation history, CSV values/privacy/escaping, and validated inquiry-prefill/create attribution with rollback on invalid origin. Test records remain in disposable in-memory PostgreSQL databases.

Browser review: desktop and 320px light/dark Analytics; weekly/monthly/quarterly/yearly switching, previous/current periods and exact comparison dates; positive and declining trajectory fixtures; live empty state; initial loading, CSV success and refresh failure with a retained report and disabled export. All five exact-value tables were expanded by keyboard on a 12-month report at 320px, with page width 320px and no table/page overflow; disclosure and previous-period focus outlines were visible. The previous-period trigger retained focus after its refresh. The downloaded weekly CSV matched the displayed income/counts and was moved to ignored outputs. Current browser motion preference was no-preference; computed chart motion was 0.32 seconds and one iteration. Live reduced-motion preference switching was not emulated. The temporary populated preview was stopped, viewport overrides reset, and the live light Analytics page left open on port 3001. No demonstration bookings, receipts, inquiries, or saved theme preferences were written to the real venue database.

Evidence (fictional preview figures): outputs/analytics-3d-charts-preview.jpg, analytics-3d-bars-dark.jpg, analytics-desktop-dark.jpg, analytics-mobile-dark.jpg, and analytics-mobile-tables.jpg. Live zero-data evidence: outputs/analytics-live-empty.jpg. Aggregate export check: outputs/analytics-verified-week.csv. The older analytics-populated-overview.jpg was captured before compact KPI formatting and is not final evidence.

Limits: actual 200% text scaling / 400% browser zoom, live reduced-motion emulation, screen readers, real devices/virtual keyboards, every blended contrast pair, recovery after an outage, and human evaluation remain unverified. Incomplete-attribution/undated-history/overpayment cases were covered by isolated automated tests, not manual populated UI fixtures. Past reports show current record outcomes and balances rather than frozen historical snapshots. Existing unrelated booking placeholder/control-border and catalog-dialog focus-return findings remain separate.

Coordination: Design Checker received the scope and reporting contract in advance and agreed to read-only review without overlapping source edits. Completed scope/evidence handoff was sent on 20 November; independent read-only review is pending. A fresh npm run format and npm run verify completed on 20 November with exit code 0, including the optimized production build (outputs/analytics-final-verify.log). Build-generated preview type includes were then removed; final formatting/type-check results are recorded in outputs/analytics-housekeeping.log. The browser evidence above is from 19 November, not a fresh 20 November live evaluation. No adviser suggestions are being implemented from the subsequent read-only audit request.

## 20 November 2026 — Admin controls and page hierarchy

User task: modernize buttons, placeholders, boxes and layouts across admin pages while keeping the interface elegant, clear, spacious, functional and focused on essential content. This is a new direct user request, separate from the earlier read-only adviser audit and completed Analytics implementation.

Source ownership: admin panel developer notified Design Checker before edits. Design Checker explicitly confirmed admin ownership of components/admin styling, forms/page composition and focused dialog fixes, and remained read-only. No shared token/primitives files or other panel surfaces were edited by this design task.

Affected source: components/admin/admin.module.css; AdminWorkspace.tsx; Forms.tsx; BookingDetail.tsx; AdminOverviewSections.tsx; ServicesPackages.tsx; CatalogEditor.tsx; SystemSettingsForm.tsx; AnalyticsOverview.tsx and its CSS Module; new AdminBadge.tsx and MobileBookingRegister.tsx. Documentation: docs/admin-panel.md and this record. Existing unrelated local work and earlier Analytics source were preserved.

Implemented: consistent token-based controls/cards/spacing and opaque input hints; stronger semantic control boundaries; quieter refresh actions and clear primary buttons; optional search filters with active counts, applied scopes and result status; client/event/agreement form fieldsets and first-field focus; labeled mobile registers and team cards; readable receipt cards with expandable correction forms; contextual receipt/agreement sections; collapsible advanced Settings and all-time Analytics details; an explicit theme-selection checkmark and compact switch track inside a 44px target. Essential data/actions remain reachable. Server workflows, role permissions, independent business statuses, cash/confirmation guards, Analytics definitions and export protections were not changed.

Interaction fixes: booking reviews focus their heading, scroll into view without animation and return to their opener (search is the fallback). Catalog uses the existing shared focus-containment helper; Escape/Cancel and successful category-save focus return were manually verified, including the fallback after the original empty-category trigger disappeared. Duplicate-slug failure retains the typed name/slug, focuses its persistent alert and returns the editor scroll to the top. Native sticky editor header/actions remain usable at 320px. Contextual receipt corrections preserve the original reason/confirmation flow and role guards.

Browser checks on 20 November: all twelve admin screens (Dashboard, Booking, Contract, Calendar, Inquiries, Payment, Services & Packages, Analytics, Team, Settings, System Logs, Profile) were visited with populated disposable fixtures at desktop (1280px viewport) and 320px in light/dark themes. Document width did not exceed the viewport. Representative forms, records, receipts, dialogs, Settings, profile, calendar and directory layouts were visually inspected. All five expanded yearly Analytics data tables fit 320px (about 254px table width). Search was tested with zero matches and a specific reference; results were announced. Native keyboard disclosures, visible focus, booking-open/close focus, new-request first focus, modal forward/reverse Tab, Escape, Cancel, successful category save and duplicate-slug error were exercised. A dark package editor also retained focus containment and Escape return. Advanced Settings were expanded at 320px without overflow. Theme saves and one hidden-from-clients category creation occurred only in the disposable database. No real venue records or saved preferences were changed.

Rendered contrast checks: placeholder opacity was 1, with 16px input text. Placeholder contrast was 7.28:1 in light mode and 9.30:1 in dark mode. Derived field borders measured 3.93:1 against a light card / 3.43:1 against the light canvas, and 5.91:1 against a dark card / 6.93:1 against the dark canvas. These are measured pairs, not a full WCAG conformance claim. The approved palette/fonts remain in use; no competing colors or font family was introduced.

States/evidence: initial loading, real empty bookings, populated records, search-empty feedback, catalog save success/disabled controls, persistent server validation, and report refresh failure were checked. The stopped-preview report kept its visible dates/last successful data and disabled CSV export. The preview was stopped, temporary viewport overrides reset and the live light Booking page left open on port 3001. Switching between test/live localhost ports generated development JWT secret-mismatch notices; normal authorized local entry restored the main session. Authentication settings/code were not modified, and an empty console was not claimed.

Screenshots: outputs/admin-refinement-live-bookings.jpg and admin-refinement-live-form.jpg show the live empty-data view. Fictional fixture evidence: admin-refinement-bookings-light.jpg, admin-refinement-booking-mobile.jpg, admin-refinement-form-mobile.jpg, admin-refinement-receipts-mobile.jpg, admin-refinement-dialog-mobile.jpg, admin-refinement-booking-dark-mobile.jpg, admin-refinement-settings-dark.jpg, admin-refinement-team-dark.jpg and the per-screen admin-refinement-*-light.jpg files. The report failure is in admin-refinement-report-error.jpg. Populated figures/names are temporary test fixtures, not live business data.

Verification: focused TypeScript/lint checks passed during implementation. npm run format and npm run verify completed on 20 November with exit code 0: formatting, all 45 foundation checks, boundaries/hygiene, strict TypeScript, 7 chatbot / 15 admin / 6 developer tests, zero-warning lint and optimized production build. Evidence: outputs/admin-refinement-verify.log. The isolated build preserved the running development server; only its temporary admin-preview type includes/imports were restored afterward. Final formatting/type-check evidence is in outputs/admin-refinement-final-checks.log. No new implementation-mirroring tests were added for reversible styling; existing domain, workflow, report and privacy tests remain required.

Limits: actual 200% text scaling / 400% browser zoom, live reduced-motion emulation, screen readers, real devices/virtual keyboards, every blended contrast pair and all mutations/edge states were not manually verified. Reduced motion was checked in source; the new JavaScript focus scroll is instantaneous. Package-save pagination/fallback focus, every financial/contract mutation and outage recovery were not manually exercised. No outbound notifications, contracts, real payments, authentication changes or adviser-plan implementations were performed.

Design Checker completed an independent scoped read-only review on 20 November: sampled Booking controls resolved the earlier placeholder/control-border findings; native dialog keyboard/Escape/Cancel, search/filter feedback and mobile yearly data disclosures were independently checked. Its own 45 design assertions passed, and it inspected the successful 28-test/lint/build/final-check logs. It reported one P2: content overlapped the transparent sticky mobile header. Populated/dark and category-save/error cases relied on the supplied fixture evidence. Its review retains the stated zoom, motion, assistive-technology, real-device and workflow limits; it is not universal conformance or broad adviser/workflow approval.

## 20 November 2026 — Sticky admin header follow-up

Design Checker finding: at 320px, scrolled Analytics summary content could show through the transparent sticky header and overlap the page title/account controls. The supplied receipt screenshot showed the same problem. Admin panel developer owns this scoped correction; Design Checker remains read-only.

Changed components/admin/admin.module.css only: the sticky topbar now uses the opaque approved admin page-surface token in both themes. Admin documents with an actual topbar reserve 96px of scroll clearance using shared spacing/header tokens; the booking detail margin is reduced to the normal spacing token to avoid adding the old header offset twice. Login/public surfaces, business behavior and shared tokens are unchanged.

Targeted browser checks: a disposable preview on 127.0.0.1 kept its cookies separate from the live localhost session. At 320px, all five yearly Analytics tables were keyboard-expanded in light and dark themes. Header background resolved to rgb(245,239,225) and rgb(33,25,22), respectively, with no content bleed. The sticky header ended at y=62; the focused report disclosure remained at y=559–603. Reverse Tab in light mode put the prior disclosure at y=448–492. The page width stayed 320px. The mobile dark sidebar logo/navigation remained below the header, and Escape restored its toggle. Opening a booking focused its heading at y=158–185; closing returned to the record control at y=445–495, both clear of the header. Viewport overrides were reset and the temporary preview was stopped. No real settings/data or authentication changes were made.

Evidence: outputs/admin-header-light-mobile.jpg, admin-header-dark-mobile.jpg and admin-header-booking-focus-mobile.jpg show fictional populated preview data. Actual 200% text/400% zoom, live reduced-motion emulation, screen readers/real devices and full workflow evaluation remain outside this targeted review.

Verification: npm run format and npm run verify completed on 20 November with exit code 0, including all 45 design assertions, boundaries/hygiene, strict types, all 28 tests (7 chatbot / 15 admin / 6 developer), zero-warning lint and the optimized production build. Log: outputs/admin-header-verify.log. The isolated build's temporary preview type includes/imports were restored afterward; final formatting and type checks passed with exit code 0 (outputs/admin-header-final-checks.log).

Design Checker independently rechecked the live light Analytics view at 320px and marked the P2 resolved with no new findings. It confirmed the opaque header (bottom y=62), 96px document scroll padding, no page overflow and keyboard access to all five data disclosures. Last-summary focus was visible at y=475–519; reverse Tab focus was at y=406–450. Its independent screenshot is C:/Users/jerom/.codex/visualizations/2026/11/20/01a1e7c9-e34b-7a63-9beb-e82e9a11736e/admin-header-corrected-independent.jpg. Dark and populated booking checks relied on the owner-supplied screenshots and measurements above. It restored the normal light Booking view/viewport without saving data. The broader review limits remain unchanged.

## 20 November 2026 — Persistent admin header

User task: add a header to the admin panel. Admin panel developer owns this focused change; Design Checker confirmed no overlapping edits and remains read-only. No shared foundations or other panel surfaces changed.

Affected files: components/admin/AdminShell.tsx, components/admin/admin.module.css and docs/admin-panel.md. The existing semantic banner is now visually distinct: an opaque card surface and subtle approved divider separate it from the page canvas. Its current-page title remains visible with the sidebar expanded, collapsed or open as a mobile drawer. The title uses shared serif/type/weight tokens; existing page h1 headings remain unchanged. Notification/profile controls, their spacing and 44px targets, sidebar toggle behavior, approved palettes and 96px scroll clearance are preserved. No additional actions, recurring motion, business logic or authentication changes were introduced.

Browser checks: desktop and 320px light/dark views; persistent title across desktop collapse/expand and mobile drawer open/Escape; Dashboard, Services & Packages, Settings, System Logs and My Profile context; single page h1 in sampled screens; keyboard notification/profile open/Escape with focus return and visible outlines. Services & Packages truncates at 320px while retaining its full title and accessible text, with the full page heading below. All three account controls measured 44px square. At 320px the header ended at y=62 and page width remained 320px. The dark header stayed at top=0 after an 844px scroll, with an opaque rgb(48,38,34) card surface; the light header uses rgb(255,255,255). Existing notification loading and loaded/empty page states were observed. No new data-dependent header states were added.

Evidence: outputs/admin-new-header-desktop.jpg, admin-new-header-mobile.jpg, admin-new-header-dark-desktop.jpg and admin-new-header-dark-mobile.jpg use fictional disposable preview records. outputs/admin-new-header-live.jpg shows the real empty Booking page with the new header. Only the disposable database's appearance preference was saved for theme checks. The preview was stopped and viewport reset; the normal light Booking page remains open on port 3001. No live settings, venue records or authentication policies were changed. Stale preview cookies generated development JWT secret-mismatch diagnostics before test sign-in; these did not change the main localhost session.

Limits: actual 200% text scaling / 400% native browser zoom, live reduced-motion emulation, screen readers and real devices were not checked. Existing reduced-motion rules remain unchanged, and the header adds no motion. This is a focused header review, not a new evaluation of every workflow, error case or WCAG conformance.

Verification: npm run format and npm run verify completed with exit code 0 on 20 November, including formatting, 49 palette/semantic contrast checks, boundaries/hygiene, strict types, all 28 tests, zero-warning lint and the optimized production build. Log: outputs/admin-new-header-verify.log. Only the isolated build's temporary admin-preview type includes/imports were restored afterward. Final repository formatting and type checks passed with exit code 0 (outputs/admin-new-header-final-checks.log).

Design Checker completed its independent targeted read-only review with no actionable findings in the sampled scope. It checked live light Booking at 1280px with both sidebar states, Services & Packages at 320px (87px ellipsized title, full accessible text/main heading), header opacity/divider, one main h1, all three 44px account targets and no page overflow. Mobile drawer and notification/profile Enter/Tab/Escape operation retained visible focus and returned it to the relevant trigger. Scrolled header top=0 and 96px clearance confirmed the earlier P2 remains resolved. Its dark review used the supplied fixture evidence rather than new runtime checks. Independent evidence: C:/Users/jerom/.codex/visualizations/2026/11/20/01a1e7c9-e34b-7a63-9beb-e82e9a11736e/admin-persistent-header-desktop-independent.jpg and admin-persistent-header-mobile-independent.jpg. It restored the expanded light Booking view and normal viewport with menus closed, without saving data or settings. Broader review limits above remain unchanged.

## 20 November 2026 — Dashboard left gutter and logo visibility

User task: extend Dashboard width toward the left and slightly enlarge the Zion logo. Admin developer owns AdminShell.tsx/admin.module.css; Design Checker confirmed no overlap and stays read-only. No shared foundations, other panel surfaces, business logic, authentication or source assets changed.

Implementation: a Dashboard-only content class gives its desktop main/header the same fluid 16–24px left gutter. At 1280px this extends content 12px farther left (36px to 24px); at 1600px the main gutter falls from 52px to 24px. Other pages retain their existing gutters. The existing sidebar logo grows from 40px to 48px square using the shared spacing token; local insets/gap keep the full organization name clear of the toggle and center the mark in the collapsed rail. The mobile menu/header clearance and existing sidebar effects remain unchanged. docs/admin-panel.md describes these adjustments.

Browser checks: light live Dashboard at 1280px and disposable light/dark preview at desktop/320px. Main/header left padding matched at 24px at 1280/1600 and 20.48px at 1024; Booking retained 36px at 1280. At 320px, main padding remained 16px, header menu clearance 76px, header bottom 62px and page width 320px. The enlarged logo measured 48px square at x=16; expanded brand ended near x=217.5 before the 44px toggle at x=222. Collapsed logo bounds x=16–64 are centered in the 80px rail, aligned with the toggle center at x=40. Keyboard collapse/expand, focus reveal of the expand icon, navigation focus and mobile drawer Escape/focus return worked with visible outlines. The accessible dashboard home-link name remains unchanged. No new motion or data-dependent states were introduced.

Evidence: outputs/admin-dashboard-width-live.jpg is the real light empty-data Dashboard. Fictional preview screenshots: admin-dashboard-width-collapsed.jpg, admin-dashboard-logo-mobile.jpg, admin-dashboard-logo-dark-mobile.jpg (Settings drawer), admin-dashboard-width-dark.jpg and admin-dashboard-width-dark-mobile.jpg. Theme saves occurred only in disposable memory; no live preference or venue records changed. The preview was stopped, viewport override reset and the live light Dashboard remains open on port 3001.

Review limits: native 200% text scaling/400% zoom, live reduced-motion emulation, screen readers/real devices and all workflow states were not checked. Existing reduced-motion rules remain intact. A long fictional cash total still extends beyond its KPI card at 1280px; this existing large-value formatting concern was observed and handed off separately, without broadening the requested width/logo change. The zero-data live state and normal text/layout remain readable; no universal conformance claim is made.

Design Checker completed an independent read-only review on 20 November with no new actionable findings in the requested scope. Its live 1280px and 320px measurements confirmed the gutters, 48px logo, expanded toggle clearance, collapsed centering, keyboard navigation/focus and mobile Escape return above. It restored the expanded desktop view and viewport without saved data/preferences changes. Independent evidence: C:/Users/jerom/.codex/visualizations/2026/11/20/01a1e7c9-e34b-7a63-9beb-e82e9a11736e/admin-dashboard-width-independent.jpg and admin-dashboard-logo-mobile-independent.jpg. Dark runtime and 1600/1024px checks rely on owner evidence. The existing large-cash KPI overflow remains a separate open finding; broader review limits remain unchanged.

Verification: npm run format and npm run verify finished with exit code 0 on 20 November, including 49 palette/semantic contrast checks, boundaries/hygiene, strict TypeScript, all 28 tests (7 chatbot / 15 admin / 6 developer), zero-warning lint and the optimized production build. Evidence: outputs/admin-dashboard-width-verify.log. Only the isolated build's temporary admin-preview type includes/imports were restored afterward; final repository formatting and type checks also passed with exit code 0 (outputs/admin-dashboard-width-final-checks.log).

## 20 November 2026 — Header beneath sidebar and collapsed page labels

User correction: restore the page name only when the sidebar is collapsed, revert the Dashboard width change, and extend the admin header toward the left. The user clarified that the header must be beneath the sidebar. This supersedes the earlier persistent-title and Dashboard-gutter requests; the enlarged 48px logo is retained.

Scope/ownership: AdminShell.tsx, admin.module.css and docs/admin-panel.md. Admin developer notified Design Checker before edits and after the layering clarification; it confirmed read-only review without overlap. No shared foundation, other panel, asset, authentication, data or business workflow changes.

Implementation: the opaque sticky banner spans the root top row behind the full-height desktop sidebar. Foreground stacking is sidebar 47 above header 46, with the existing toggle above both at 48. The logo remains in the sidebar. Header controls reserve its current expanded/collapsed width plus the original content gutter; the offset follows the existing sidebar transition and reduced-motion rules. The banner is outside the content column, and content minimum height accounts for its height. Dashboard's special content class/gutter override is removed, restoring the original 36px desktop / 24px medium / 52px wide gutters. The !open condition restores collapsed-only page context, including a closed mobile drawer. Main page headings remain unchanged. A local AdminBrand component preserves the existing accessible home link and 48px image in one sidebar instance.

Browser checks: live light 1280px and disposable light/dark desktop/320px preview. Expanded desktop header starts at x=0 and ends at the document edge, at y=0–70; sidebar starts y=0. Hit testing over the logo resolves inside the foreground sidebar. Expanded page label is absent; collapsing to the 80px rail shows Dashboard/Services & Packages at x=116, and expanding hides it again. The 48px logo, hover/focus expand interaction, Enter/Tab/Shift+Tab navigation and visible outlines remain usable. Main starts at y=70 with restored 36px padding; 1600px main padding is 52px and 1024px is 24px. One main h1 remains in sampled screens.

Mobile: 320px page width, main padding 16px, header control clearance 76px and header/drawer boundary y=62. Opening the drawer hides the page label, keeps a single logo/home-link instance at x=16/y=69 (48px square), and makes account controls/main content inert. Escape restores the label and returns visible focus to Open sidebar. Closed-drawer notifications and profile menus still support keyboard Enter/Tab/Escape and focus return. Long Services & Packages context retains its full accessible text. The dark Settings header remained opaque rgb(48,38,34) at top=0 after scrolling, with 96px document scroll clearance; no new loading/error data states were added.

Evidence: outputs/admin-header-under-sidebar-live.jpg and admin-header-under-sidebar-collapsed.jpg show the real empty-data view. Fictional preview evidence: admin-header-under-sidebar-mobile.jpg, admin-header-under-sidebar-dark.jpg, admin-header-under-sidebar-dark-mobile.jpg (scrolled Settings), and admin-header-under-sidebar-dark-drawer.jpg. Theme changes occurred only in disposable memory. Preview stopped and viewport reset; the live expanded light Dashboard remains open on port 3001. No live preferences or venue records changed.

Limits: native 200% text scaling/400% zoom, live reduced-motion emulation, screen readers, real devices and broad workflow states were not checked. The existing reduced-motion rule covers the new header offset transition. The previously recorded long fictional cash-value KPI overflow remains a separate open finding. This is a focused layout review, not universal accessibility conformance.

Design Checker independently completed the targeted read-only review on 20 November with no new actionable findings in the corrected scope. Its live light 1280px measurements confirmed header x=0/width=1269.6 (document 1270), y=0–70 and z=46, sidebar top=0/z=47, toggle z=48, foreground logo hit testing, restored 36px main gutter and collapsed-only title at x=116. It confirmed one h1/brand link, mobile 320px geometry, inert background, keyboard drawer/account behavior, visible focus, opaque scrolled header and 96px clearance. Evidence: C:/Users/jerom/.codex/visualizations/2026/11/20/01a1e7c9-e34b-7a63-9beb-e82e9a11736e/admin-layered-header-desktop-independent.jpg and admin-layered-header-mobile-independent.jpg. Dark runtime and 1600/1024px checks rely on supplied owner evidence. It restored expanded light Dashboard/viewport with menus closed and no saved changes. The separate KPI finding and broader review limits remain unchanged.

Verification: npm run format and npm run verify completed with exit code 0 on 20 November, including 49 palette/semantic contrast checks, boundaries/hygiene, strict TypeScript, all 28 tests (7 chatbot / 15 admin / 6 developer), zero-warning lint and the optimized production build. Evidence: outputs/admin-header-under-sidebar-verify.log. Only the isolated build's temporary admin-preview type includes/imports were restored afterward. Final repository formatting and type checks also passed with exit code 0 (outputs/admin-header-under-sidebar-final-checks.log).

## 20 November 2026 — Header removal and standalone System Logs

User task: remove the admin header, move System Logs into the sidebar immediately above Settings, and remove it from inside Settings. This supersedes earlier header and Settings-tab requests. Admin developer notified Design Checker before edits; it confirmed source ownership and remains read-only. No shared foundation or other panel changes.

Affected source: components/admin/AdminShell.tsx, AdminNavIcon.tsx, AdminWorkspace.tsx, admin.module.css; app/admin/(panel)/[section]/page.tsx and settings/logs/page.tsx; one notification href in lib/admin/service.ts. The unused SettingsSections.tsx component and its CSS/import/rendering were removed. docs/admin-panel.md reflects the new layout and URLs.

Implementation: no header/banner element, header surface/divider, sticky band or current-page indicator remains. The retained bell/profile/Sign out controls are a small absolute group on the page canvas, not a full-width row; they scroll with the page. Main starts at y=0, with token-based top spacing (80px desktop, 72px mobile) to keep headings clear. Final focus clearance is 16px on desktop and mobile. The closed mobile menu trigger scrolls with the page; only the open drawer's Close control stays fixed. The mobile backdrop covers the full viewport above the inactive account group. Sidebar branding remains 48px; existing palettes/fonts, sidebar animation, 44px controls and role/workflow protections are preserved.

Navigation: System Logs is canonical at /admin/logs, with the existing activity/filter/pagination/outbox/workflow content. It appears directly above Settings at the sidebar bottom, with its own active shape/aria-current and the existing time-past icon previously used by the Logs tab. Settings has no section tabs or link to Logs inside its main content. /admin/settings/logs retains its existing authentication/password-change guards and redirects to /admin/logs. Dashboard queue and notification delivery-review hrefs now use the canonical path. No log records, API endpoints, database schema or processing behavior changed.

Initial browser/route checks: live light Dashboard/Settings/Logs and disposable light/dark desktop/320px views. Header count was 0 and a single main h1 remained in sampled pages. The account group measured 143×44px at desktop y=12, with no full-width background; it moved offscreen (top=-560 at scrollY=568) rather than sticking. Logs and Settings selected only their own sidebar link, and Settings had no Logs tab/link in main. The authenticated old bookmark landed at /admin/logs; unauthenticated HTTP checks of both paths returned 307 to /admin. The Dashboard queued-notices link opened /admin/logs. The notification delivery-review href was checked in source, not triggered with a failed-delivery fixture.

At 320×568, both bottom links stayed visible (Logs y=450–496, Settings y=502–548) while the main menu scrolled independently. Thirteen keyboard Tab steps cycled through the brand, all nine modules, Logs, Settings and back to Close sidebar; all focused destinations were visible. Escape returned visible focus to Open sidebar. Main/account controls were inert while the drawer was open. Mobile notifications/profile Enter/Tab/Escape preserved visible focus and returned to their triggers. The initial dark Logs pass retained 320px page width and 76px focus clearance; focusing Filter after scrolling placed it at y=355–405. The later mobile-toggle correction below removes that obsolete clearance. Expanded/collapsed log navigation and compact titles were checked.

Initial evidence: outputs/admin-no-header-live.jpg shows the live empty Dashboard. Fictional preview evidence: admin-no-header-settings-light.jpg, admin-no-header-logs-collapsed.jpg, admin-no-header-mobile-menu.jpg, admin-no-header-mobile-menu-dark.jpg, admin-no-header-logs-dark.jpg, admin-no-header-logs-dark-mobile.jpg and admin-no-header-signout-preview.jpg. The old scrolled dark-mobile image contains the subsequently corrected toggle overlap and is not final evidence for that state. The retained profile Sign out returned the disposable preview to its empty login form; its callback used the localhost hostname alias on the same preview port. The main localhost:3001 session was separately checked and remained authenticated. Only disposable appearance preferences/session state changed. No live settings or venue records were written.

Limits: native 200% text scaling/400% zoom, live reduced-motion emulation, screen readers/real devices, password-change-required UI and all financial/outbox/filter edge states were not manually checked. Existing reduced-motion rules remain in source. Log filtering/processing and financial workflows were preserved, not broadly re-evaluated. Prior large-value Dashboard KPI overflow remains separately open. No universal conformance claim is made.

Design Checker independently confirmed the requested layout, navigation, canonical/legacy routing, source guards, keyboard/account interactions, 320px geometry and separate Settings content, then reported one P3: the transparent fixed mobile toggle overlapped scrolled description text. It reproduced this at scrollY=85.6 in Settings, with the toggle at y=9–53. Its evidence is C:/Users/jerom/.codex/visualizations/2026/11/20/01a1e7c9-e34b-7a63-9beb-e82e9a11736e/admin-floating-toggle-text-overlap.jpg. Successful initial-layout evidence in that directory: admin-no-header-settings-independent.jpg, admin-no-header-mobile-menu-independent.jpg and admin-no-header-dashboard-independent.jpg. Dark runtime, anonymous HTTP and disposable Sign out checks used owner evidence. The first full npm run format/verify passed with exit code 0 (49 contrast checks, 28 tests, lint/build; outputs/admin-no-header-verify.log), but precedes this P3 correction.

P3 correction: the user had requested a plain toggle without a background, so the closed mobile trigger now uses the positioned root and scrolls with content. The drawer-open control remains fixed. Desktop rail behavior is unchanged. Mobile document clearance is reduced to 16px because no closed-state fixed control overlaps main content. In natural live light and disposable dark Settings at 320×568 and scrollY=85.6, the 44px trigger was at y=-76.6 to -32.6, and a hit test at (40,30) resolved to the paragraph rather than the button. Keyboard focus brought the trigger back to y=9/scrollY=0 with a visible outline. Enter opened the drawer with a fixed 44px Close control at y=9 and inert main/account content. Escape returned visible focus to the absolute trigger at y=9 in both themes. Header count remained 0. Final evidence: outputs/admin-no-header-toggle-light.jpg, admin-no-header-toggle-dark.jpg, admin-no-header-toggle-drawer-light.jpg and admin-no-header-toggle-drawer-dark.jpg. The light images are the live page; dark figures/preferences are disposable. Both previews were stopped, viewport overrides reset and the live expanded light Dashboard was restored at 1280px without preference changes.

Design Checker independently resolved the P3 on 20 November with no new findings in that correction. Its exact live light reproduction confirmed the offscreen closed trigger, paragraph hit test, 16px clearance, native keyboard return at y=9/scrollY=0, fixed 44px drawer Close, inert background and Escape return. Its settled drawer measured x=0/width=280px. Evidence: C:/Users/jerom/.codex/visualizations/2026/11/20/01a1e7c9-e34b-7a63-9beb-e82e9a11736e/admin-mobile-toggle-corrected-independent.jpg. Dark runtime remained owner evidence; drawer screenshots captured during motion do not establish settled geometry. Final-source npm run format/verify for this correction passed with exit code 0 (49 contrast checks, 28 tests, lint/build; outputs/admin-no-header-final-verify.log). The user then added the control/layering work below before final type-path cleanup. Earlier passed header-removal/Logs scope and review limits remain distinct from that added work.

## 20 November 2026 — Rounded controls and foreground page features

User task: increase button rounding and make controls, placeholders, boxes and page layouts more modern, presentable, responsive and functional, with features above the notification/profile area. The user explicitly answered the layering clarification: opened menus should remain on top so their options stay clickable. Header removal, standalone System Logs above Settings, the plain mobile trigger and the 48px logo remain in place.

Ownership/source: admin developer notified Design Checker of the new scope and its later confirmed menu preference. Design Checker stays read-only; earlier review does not certify these additions. Affected implementation: components/admin/admin.module.css, AnalyticsOverview.module.css and AdminWorkspace.tsx. Documentation: docs/admin-panel.md and this record. No shared foundation files, public/developer surfaces, auth guards, financial workflows, database schema or reporting definitions changed.

Implementation: the admin content context reuses the existing 16px card token for its control radius, giving main actions, form/search fields, relevant menu/catalog controls and feedback frames consistent rounded corners. Settings/status/preview/KPI boxes reuse the card radius; restrained role-based shadows clarify card/filter/report surfaces. Spacing, 44px targets and primary/secondary/destructive hierarchy remain; disabled and aria-disabled actions no longer get the main hover/press effects. Existing finite motion and reduced-motion overrides remain in use. Circular avatars/icons, sidebar curves and the background-free toggle keep their intended shapes. Login and other panels do not receive the content-scoped radius override.

Layering: the content creates a local stacking context. Actual feature children are at layer 2, with the closed account area at 1. An expanded account menu raises its group to 3, matching the user's confirmed choice. The main padding itself is not raised, so closed account triggers remain hit-testable. Native dialogs are excluded from the feature-positioning rule and retain their browser top layer. Root drawer/backdrop/sidebar layers continue above the content context.

Responsive cash fix: the earlier Dashboard large-value overflow is addressed in this new responsive scope. The existing compact formatter is used for totals of at least PHP 10,000; a visible 14px exact value appears directly below, with breaks at grouping commas and an exact accessible Payment-link name. Smaller totals are not duplicated. In the populated fixture, primary ₱20.7M and exact ₱20,722,000.00 both fit without overflow at desktop and 320px. Units and the all-time/excluding-voided scope remain explicit; no cash computation or report/export precision changed.

Browser checks: all twelve admin routes (Dashboard, Booking, Contract, Calendar, Inquiries, Payment, Services & Packages, Analytics, Team, System Logs, Settings, Profile) were visited in light/dark at 1280px and 320px: 48 DOM/layout checks, with one main h1, no app header, no unexpected page alerts, page width no greater than viewport, and sampled text/button/input radii of 16px. Evidence data: outputs/admin-controls-route-checks.json. Representative cards/forms, KPI text, menus and dialogs were visually inspected; this is not an exhaustive evaluation of every populated workflow or viewport.

Interaction checks: closed account layer 1 and feature layer 2 were measured; expanded layer 3 profile items were hit-testable and clicked successfully at desktop and mobile. Menu rows computed 16px rounding. Notification/profile Enter/Tab/Escape and click-away returned visible focus and restored the closed layer. A 288px native catalog dialog at 320px retained fixed positioning, modal/top-layer hit testing, 16px text fields (about 51px high), forward/reverse Tab containment, Escape/Cancel and opener focus return. Saving one hidden category in disposable memory succeeded and used the fallback opener; duplicate-slug failure retained both typed values and focused its visible persistent alert (top about 144px). A package editor opened with first-field focus and Cancel/Escape return. The settled dark drawer measured x=0/width=280px, kept background main/account controls inert and trapped a 13-step Tab cycle; hit testing outside it resolved to the backdrop rather than a page feature.

The real light Booking form was opened without submission: Client name received initial focus, sampled text fields were 16px rounded/about 51px high, and feature layers measured 2. Closing restored visible focus to New request. No real bookings, payments, catalogs or preferences were saved. Preview theme changes and the hidden category/error test were confined to disposable memory. The preview was stopped, viewport overrides reset, and the live light Booking register left open without a form or menu.

Evidence: outputs/admin-controls-live.jpg and admin-controls-live-form.jpg are the real empty-data view. Fictional preview images: admin-controls-dashboard-light.jpg, admin-controls-profile-menu-dark.jpg, admin-controls-menu-dark-mobile.jpg, admin-controls-dialog-dark-mobile.jpg, admin-controls-validation-dark-mobile.jpg and admin-controls-drawer-dark-mobile.jpg. Final populated mobile cash evidence is admin-controls-dashboard-mobile-light-settled.jpg and admin-controls-dashboard-mobile-dark-settled.jpg, captured at 320×844 from the visibly inspected screenshot bytes after the exact amount rendered. The older mobile-light file predates the final group-break polish, and the older mobile-dark file caught loading; neither is final KPI evidence. The populated cash values are test fixtures, not live venue income. The extra evidence preview was stopped and viewport overrides reset without source changes or live preferences being saved.

Limits: actual 200% text scaling/400% native zoom, live reduced-motion emulation, screen readers/real devices, every rendered contrast pair and all financial/contract/outbox/package-save/error scenarios were not checked. Earlier domain/API and route checks remain applicable; CSS/manual checks do not establish universal conformance. No new tests that merely mirror styling were added; the full existing gate remains required.

Verification: npm run format and npm run verify completed with exit code 0, including 49 palette/semantic contrast checks, boundaries/hygiene, strict TypeScript, all 28 tests (7 chatbot / 15 admin / 6 developer), zero-warning lint and the optimized production build. Log: outputs/admin-controls-verify.log. No source changes followed this run; only additional settled screenshots were captured. The temporary admin-preview type includes/imports were restored to the main dev paths. Final repository formatting and type checks passed with exit code 0 (outputs/admin-controls-final-checks.log).

Design Checker independently checked the live light rounded Booking controls, closed/expanded account layers, desktop/mobile menu hit testing and actual My Profile navigation, verified click-away outside the popup, native notification/profile Tab/Escape return, a fixed 288px modal with 16px/51px fields and Tab/Escape focus return, and the settled drawer/backdrop/inertness. It found no actionable control/layering issues in that scope and restored the clean expanded light Booking view/viewport without real data changes. Independent evidence: C:/Users/jerom/.codex/visualizations/2026/11/20/01a1e7c9-e34b-7a63-9beb-e82e9a11736e/admin-rounded-controls-independent.jpg and admin-rounded-dialog-independent.jpg. It inspected the 48-record layout file as owner automation evidence, not its own manual review of every state. Dark runtime, manual save/error states and populated cash remain owner evidence. Its completed review of both settled mobile images confirmed readable compact/exact values and scope, closing the previously observed cash overflow for the tested 20.7M case/layout. It reported no actionable findings in the sampled added scope; this does not establish every possible value, viewport, workflow or universal conformance. The stated review limits remain.

## 20 November 2026 — Fixed glass admin header and collapsed page indicator

User task: keep the notification bell, profile and profile menu in place as part of a header, soften page controls beneath it with blur, and restore the current page name only when the sidebar is collapsed. This supersedes the earlier no-header and foreground-page layering requests. The user's confirmed preference for opened menus to remain on top and clickable is preserved.

Ownership and scope: Design Checker was notified before edits and confirmed read-only review with no ownership overlap. Admin developer owns components/admin/AdminShell.tsx, components/admin/admin.module.css, docs/admin-panel.md and this entry. Shared tokens/primitives, other panels, navigation destinations, authentication, workflows and data definitions remain unchanged.

Implementation: a semantic fixed header spans the viewport beneath the existing sidebar. Its account controls retain their right alignment and spacing. The current route label appears only with a collapsed desktop rail or closed mobile drawer, including System Logs, Settings and My Profile. A 16px backdrop blur and 88% semantic canvas tint soften only content scrolling beneath the header; an opaque semantic surface is the fallback without filter support. A divider and restrained token-based shadow separate the layers. Header heights remain 70px desktop/62px mobile, with matching main-content top spacing and document scroll clearance. The plain mobile toggle is fixed above the clear header surface. Page features remain below the header and its open menus; the existing drawer/backdrop/sidebar and native modal top layer stay above. Popovers are bounded to the available viewport height and can scroll. Existing reduced-motion guards suppress the finite sidebar/header resize transition; no recurring effect was introduced.

Owner browser checks: the live light interface was checked at 1280px and 320×568, with expanded/collapsed rail, natural scrolling in Settings, closed/open notification and profile menus, and the mobile drawer. The desktop header stayed at y=0/70px and bell at y=12.6/44px while Settings scrolled; mobile header stayed y=0/62px and bell y=8.6/44px between scrollY=540 and 710.4. The Services & Packages indicator occupied two readable lines at 320px, with 320px document width. All twelve destinations were checked through collapsed desktop navigation: Dashboard, Booking, Contract, Calendar, Inquiries, Payment, Services & Packages, Analytics, Team, System Logs, Settings and My Profile. Each had one header and its matching label, without horizontal page overflow. Expanding the rail removed the indicator. Route evidence: outputs/admin-glass-route-checks.json.

Menu/overlay checks: profile My Profile links were hit-testable above features at desktop/mobile, with actual desktop navigation to Profile. Enter opened menus; Tab reached visibly outlined notification Close/profile identity actions; Escape returned outlined trigger focus. The 288px native category dialog remained fixed and modal above the header, focused Category name, and Escape returned to New event category without saving. Light and disposable dark drawers preserved sidebar/backdrop priority; main and header were inert. Settled dark drawer x=0/width=280px at 320×568, backdrop hit testing outside it returned Close navigation, and Escape restored outlined Open sidebar focus. System Logs/Settings remained visible at the drawer bottom. Header blur was visually inspected in live light and disposable dark scrolled Settings, including the mobile dark profile menu. Only the unsaved theme preview changed in the in-memory fixture; no real settings or business records were written. The preview was stopped, temporary viewport override reset, and the live expanded light Booking register restored with no open form/menu/dialog.

Evidence: outputs/admin-glass-desktop-light.jpg, admin-glass-scrolled-light-menu.jpg, admin-glass-mobile-light.jpg, admin-glass-mobile-light-menu.jpg, admin-glass-scrolled-dark.jpg, admin-glass-scrolled-mobile-dark.jpg, admin-glass-mobile-dark-menu.jpg, admin-glass-drawer-dark.jpg and admin-glass-live-final.jpg. The final image shows the collapsed Booking indicator; the user tab was subsequently expanded again. Dark screenshots show the fictional Preview Owner and no venue data. Screenshots caught during drawer motion were replaced with settled geometry evidence.

Full npm run format and npm run verify passed with exit code 0: 49 contrast foundation checks, architecture/client boundaries/hygiene, strict TypeScript, all 28 existing tests, zero-warning ESLint and the optimized production build. Log: outputs/admin-glass-verify.log. These checks do not validate every translucent rendered blend. After stopping the disposable preview, its generated type includes/imports were restored to the main dev paths; final repository format:check and typecheck both passed with exit code 0 (outputs/admin-glass-final-checks.log). No UI source changed after the full gate.

Design Checker completed an independent targeted read-only review on 20 November, with no actionable findings in the sampled scope. It confirmed live light desktop header/account stationarity after scrollY=720, softened scrolled content and distinct controls, collapsed Settings/My Profile indicators and expanded removal, menu hit testing and actual Profile navigation. At 320×568 it confirmed the long two-line indicator, 320px width, menu height bounds, notification/profile Enter/Tab/Escape focus, native fixed 288px modal above the header with opener return, and settled 280px drawer with inert header/main, backdrop hit testing and visible Escape return. Natural mobile Settings scrolling retained header y=0/account y=8.6; reverse Tab positioned a preceding form control at y=78, clear of the header ending at y=62. Independent evidence: C:/Users/jerom/.codex/visualizations/2026/11/20/01a1e7c9-e34b-7a63-9beb-e82e9a11736e/admin-glass-mobile-independent.jpg. It reviewed the supplied dark images and twelve-route JSON as owner evidence, not independent live dark/all-route human verification. A development issues badge was visible during its session; diagnostics were not assessed or attributed to this change, so no clean-console claim is made. It restored expanded light Booking at 1280px, menus/dialogs closed and viewport reset, without saving preferences or business records. The review retains the limits below.

Limits: native 200% text scaling/400% zoom, live reduced-motion emulation, screen readers and real devices/virtual keyboards remain unverified. The existing reduce-motion CSS guards were inspected. The opaque fallback was checked in source, not on a browser lacking backdrop-filter. Loading/empty data rendered during route checks; notification failure/password-change-required states and every operational workflow were not manually re-evaluated. No universal accessibility conformance claim is made.

## 21 November 2026 — Visual-first Dashboard and Analytics

User task: remove supporting text such as KPI comparison sentences, Comparison details, chart-data sections and overview explanations; make the current business status easier to scan visually. The user explicitly confirmed both Dashboard and Analytics. This supersedes the visible comparison/disclosure presentation approved on 20 November, not the underlying reporting definitions.

Ownership: admin developer notified Design Checker, which confirmed no overlapping edits and read-only final review. Scope: DashboardKpis.tsx/.module.css, DashboardCharts.tsx/.module.css, DashboardGreeting.tsx, Dashboard-only/Analytics heading markup in AdminWorkspace.tsx, AnalyticsOverview.tsx/.module.css, AnalyticsCharts.tsx, admin ChartPrimitives.tsx, and the admin/KPI/reporting/change-record docs. No shared foundation tokens, public/developer/receptionist surfaces, schema, services, financial definitions, data or workflows change.

Implementation: Dashboard keeps its compact neutral cards, short metric labels, totals and non-color arrow/percentage pills while removing comparison sentences and the visible Comparison details control. Greeting support prose/overline, chart explanations and chart-data controls are removed. Analytics removes explanatory report/chart/metric paragraphs and visible calculation/data disclosures, keeps concise business status and numerical change pills, and makes the existing all-time status/event-type breakdown proportional bars with labels/counts. Existing 3D SVG charts, period/date filters, CSV export, palette, fixed glass header/sidebar and reduced-motion guards remain. Short chart headings, legends, units, date scope and honest empty states remain visible; incomplete-history/attribution and operational error/loading warnings stay visible. Exact amounts, comparison scope and static data tables remain accessible offscreen. No interactive controls are placed in those hidden regions. No recurring motion or new dependencies introduced.

Owner browser checks: the real empty light Dashboard was inspected at 1280px before the local environment stopped responding. The initial format/preview attempts hit fatal out-of-memory/ArrayBuffer allocation errors. After resource contention subsided, a retry of npm run format and npm run verify passed all 49 design foundation checks, boundaries/hygiene, TypeScript, 28 tests, zero-warning lint and the production build. No checks or rules were weakened. Verification and preview were then run separately. Logs: outputs/admin-visual-format-memory-failure.log, admin-visual-format.log and admin-visual-verify.log.

A populated fictional in-memory fixture at 127.0.0.1:3014 was checked at 1280px desktop and 320×568 mobile in light/dark. Dashboard totals/arrow-percent badges, 3D charts and legends remained readable without the former comparison rows. The fictional annual sales total PHP9,665,500 displayed PHP9.7M, while the accessible card name retained the exact total, PHP1,698,000 change and 21.3% trajectory. The Dashboard selector switched to twelve month ticks. Native Tab reached sampled KPI links and the chart selector with solid visible focus. Analytics quarterly Apply, previous quarter and Current period controls worked, then Monthly was restored. CSV export succeeded for the displayed report, with its header/date read from outputs/admin-visual-analytics-fixture.csv; it contains fictional aggregate data only. Period controls retained persistent labels and visible focus in both themes, including mobile Previous/Next at y=360/286.4 below the 62px header. Both documents stayed 320px wide with no page overflow. The five Analytics tables retained captioned static accessible content, all visible details disclosures were absent, and both pages had zero interactive descendants in visually hidden regions.

Analytics income/collection charts and labelled proportional reservation/event-type bars were visually inspected. Header/sidebar remained above scrolling content. The only saved theme change was in the disposable fixture. Stopping that server and pressing Refresh produced a visible alert and retained the prior charts, with explicit last-successful-report feedback and an enabled retry. The temporary tab was closed and viewport reset. No real records or saved preferences were changed.

Design Checker source review found one P2: current pending balance and approved pipeline had lost their visible current-snapshot qualifier under historical reports. The labels were corrected to Current pending balance and Current approved pipeline, without restoring explanatory prose or changing aggregates. Design Checker independently verified and closed that source finding. The corrected labels are visible in the dark Analytics and light portfolio evidence. Source review also confirmed retained static exact data, no invisible focus controls, non-color indicators, quality/error notices, native filters/export and reduced-motion guards. Its review of all thirteen submitted screenshots found no further actionable issues in the shown frames, while distinguishing supplied owner evidence from independent live checks and noting partial lower-mobile-chart coverage.

Final npm run format and npm run verify after the correction passed with exit code 0, including all 49 design foundation checks, boundaries/hygiene, strict TypeScript, 28 tests, zero-warning lint and optimized build (outputs/admin-visual-final-verify.log). The disposable preview type includes were removed; final repository format:check/typecheck also passed with exit code 0 (outputs/admin-visual-final-checks.log). No app source changed after the full gate. The already-running port3001 server was preserved when a restart attempt returned EADDRINUSE. A fresh browser tab recovered the real authenticated light workspace; the earlier generated network-error tab could not be closed through the browser API. Real Dashboard sales-card Enter navigated to Analytics, where the current qualifier and zero data loaded without an alert. Dashboard was then left expanded at 1280px with no dialog/menu, and viewport override reset. Final real evidence: outputs/admin-visual-dashboard-live-final.jpg and admin-visual-analytics-live-final.jpg.

Design Checker completed independent sampled live review on 21 November with no further actionable design findings. It checked the real light Dashboard at 1280px and both pages at 320×568 with zero venue data, all four KPI links and period controls with visible keyboard focus, sales-card Enter navigation, twelve-month selection and its twelve exact accessible rows, full lower Dashboard activity/reservation/cash charts, and Analytics income/collection/event/conversion labels, units, axes, legends and honest empty states. Chart cards measured 288px wide with 286px client/scroll widths; documents stayed 320px wide. Quarter Apply/Previous/Current and Monthly restore worked through the keyboard. Current pending balance and Current approved pipeline stayed explicit under historical Q3 2026, including a readable mobile pipeline label. It confirmed zero visible details controls, zero controls inside srOnly regions and three/five captioned accessible tables. One return navigation immediately after viewport reset stalled; a direct page load recovered it, and settled desktop Dashboard → Analytics → Dashboard Enter navigation passed on retest. This was not reproduced or diagnosed as a source regression; no clean-console claim is made. It restored expanded light Dashboard, default 1280px viewport, scrollY=0, six-month default and no menus/page alerts, closed only its temporary tab, and left the owner's deliverable intact. No source, real settings/data, exports or runtime processes were changed by the reviewer.

Independent images: C:/Users/jerom/.codex/visualizations/2026/11/21/01a1e7c9-e34b-7a63-9beb-e82e9a11736e/dashboard-cleanup-desktop-independent.jpg, dashboard-cleanup-mobile-chart-independent.jpg, dashboard-cleanup-mobile-cash-independent.jpg, analytics-cleanup-mobile-collection-independent.jpg, analytics-cleanup-mobile-events-independent.jpg, analytics-cleanup-mobile-conversion-independent.jpg, analytics-cleanup-mobile-snapshot-independent.jpg and dashboard-cleanup-final-independent.jpg. Populated values, runtime dark theme, CSV and forced failure remain owner verification plus independent screenshot/source review, not independent live checks. The limitations below remain; this is a completed scoped review, not universal conformance or deployment approval.

Evidence under outputs/: admin-visual-dashboard-live.jpg (real empty data), admin-visual-dashboard-populated-light.jpg, admin-visual-dashboard-mobile-light.jpg, admin-visual-dashboard-dark.jpg, admin-visual-dashboard-mobile-dark.jpg, admin-visual-analytics-light.jpg, admin-visual-analytics-charts-light.jpg, admin-visual-analytics-mobile-light.jpg, admin-visual-analytics-mobile-charts-light.jpg, admin-visual-analytics-dark.jpg, admin-visual-analytics-mobile-dark.jpg, admin-visual-portfolio-light.jpg and admin-visual-refresh-error.jpg. Populated figures and Preview Owner are fictional. The light Analytics overview was captured before the compact Current-label correction; the later dark/portfolio images show those corrected labels.

Limits: native 200% text scaling/400% zoom, live reduced-motion emulation, assistive technologies/real devices, every rendered contrast blend and populated incomplete-history/new-baseline UI variants remain unverified. Existing aggregate tests cover history gaps and date/financial definitions; source guards were inspected. The earlier independent review of prior layouts is not a review of this new cleanup. No universal conformance claim is made.

## 21 November 2026 — Zeni chat redesign and final design review

User task: use the supplied Zeni receptionist image and professional, warm greetings,
then remove the Ask Zion wording and rebuild the widget as a clean, elegant chat
interface. The later layout request supersedes the icon-only presentation and its
source/screenshot review. The user subsequently instructed Design Checker to continue.

Client panel developer implemented the saved redesign and handed source ownership
to Design Checker after its turn stopped at a usage limit. The receptionist owner
confirmed no overlapping edits. Design Checker preserved that layout, completed
live review and corrected one local keyboard focus defect. No new feature work,
shared tokens/primitives, API, source-ranking, privacy or origin-guard changes.

Affected files: components/chatbot/Chatbot.tsx, Chatbot.module.css, ChatMessage.tsx,
config/chatbot-receptionist.ts, the greeting/thanks branch in lib/chatbot/retrieval.ts,
and public/images/chatbot/zeni-receptionist.webp. Documentation: docs/chatbot.md,
architecture.md and this entry. The client implementation uses the shared typography,
semantic colors, spacing, sizing, radii and motion tokens; no independent palette
or font stack was added.

The launcher reads Chat with Zeni, and the compact dialog identifies Zeni as Zion's
virtual receptionist. Incoming/outgoing bubbles use sender text and alignment as
well as color. The transcript scrolls above a stable composer, with compact quick
replies, linked exact source excerpts, additional-source disclosures and a staff
contact route. Enter sends, Shift+Enter creates a newline, and active composition
is preserved. Empty/pending send actions and pending quick replies are disabled.
The message label, count, privacy help and persistent errors remain visible. Start
a new chat clears the in-memory exchange history; no conversation is persisted.
The supplied 270-frame asset is represented by a transparent 192px, 9,276-byte
static WebP. Independent RIFF inspection found ALPH/VP8 content and no ANIM/ANMF
chunks. Finite hover transitions have a local reduced-motion guard.

Live checks used the existing localhost:3001 FAQ page and final widget at 1280x800,
320x568 and a short-height 320x256 viewport. The native dialog remained modal,
with readable welcome/header, 16px message input, visible keyboard focus and no
horizontal overflow within the dialog, transcript or a 600-character draft.
At 320x568 its dialog was x8/y8, about 298x552; client/scroll widths were 297/297
and transcript widths 291/291. The composer stayed below the scrolling transcript.
At 320x256 the whole dialog scrolled to keep the input reachable. This short-height
check is not a claim of actual 400% browser zoom or 200% text-scaling coverage.

Keyboard testing found initial Shift+Tab from the nonsequential heading could move
focus to the body. Chatbot.tsx now sends that case to the final enabled composer
control before using the existing shared focus helper for normal Tab boundaries.
Retests passed for initial reverse Tab with an empty message and with a draft,
forward/reverse wrapping, Start a new chat resetting to the heading, and Escape
returning focus to the launcher. The shared helper was not changed. One preliminary
DOM probe selected the separate navigation dialog; scoped Zeni-dialog measurements
confirmed focus stayed inside after the correction.

The first final gate passed formatting, design/boundary/hygiene checks, TypeScript
and all 28 tests, then caught a noninteractive tabindex on the role=log transcript.
The unnecessary Tab stop was removed without changing its log semantics or relaxing
the accessibility rule. Focusable transcript controls retain keyboard scrolling:
at 320px, PageUp moved scrollTop from 968 to about 706 and PageDown returned to about
966 while the input stayed at y445.6. Initial reverse Tab, Escape/focus return and
short-height access were rechecked; focused ESLint passed. The first failed gate is
retained as outputs/zeni-redesign-verify.log; final-source verification is separate.

Observed final states: empty welcome, pending reply, successful Good day exchange,
location/source reply, keyboard-expanded additional source, live-booking staff
handoff, new-chat reset and empty-send disablement. Shift+Enter added a newline
without submitting; Enter sent the trimmed question. Contact navigation closed the
modal and opened /contact. The existing 127.0.0.1:3001 origin rejection was reproduced
at desktop: the question was retained, remained editable, had aria-invalid and an
associated persistent alert. The guard remains unchanged. No venue records,
preferences, external messages or real inquiry submissions were created. The
viewport override was reset and only the review's two temporary tabs were closed.

Final evidence under
C:/Users/jerom/.codex/visualizations/2026/11/21/01a1e7c9-e34b-7a63-9beb-e82e9a11736e/:
zeni-redesign-desktop-light.jpg, zeni-redesign-mobile-light.jpg,
zeni-redesign-launcher-light.jpg, zeni-redesign-mobile-sources.jpg,
zeni-redesign-short-height.jpg and zeni-redesign-error-light.jpg (desktop error).
The error frame predates only the nonvisual transcript Tab-stop removal; the other
frames were recaptured afterward.
The earlier client zeni-welcome-*.jpg and outputs/client-zeni-verify.log describe the
superseded intermediate presentation, not final redesign acceptance.

Final-source npm run format and the unchanged npm run verify passed (exit 0):
formatting, 49 palette/semantic contrast checks, 741-file client boundary,
architecture/filesystem hygiene, strict TypeScript, all 28 tests (7 chatbot,
15 admin, 6 developer), zero-warning ESLint and the optimized production build.
Logs: outputs/zeni-redesign-final-format.log and zeni-redesign-final-verify.log.
The gate used isolated chatbot output, a 768 MB Node heap and one-core affinity on
its parent only to manage existing memory pressure; the parent's original affinity
was restored afterward. No unrelated runtime was stopped and no checks, rules or
assertions were weakened. The temporary chatbot-preview type metadata was cleaned
up while preserving unrelated configuration. App source was not changed after the
successful full gate. Final cleanup checks and owner handoff are recorded below.

Post-cleanup global npm run format:check and npm run typecheck passed (exit 0;
outputs/zeni-redesign-final-checks.log). tsconfig.json and next-env.d.ts match their
pre-build snapshots. The verified scope, corrections, actual results, screenshots
and remaining limits were sent to the existing Client panel developer and
receptionist chatbot chats. Code ownership was returned; no additional feature
implementation or duplicate gate was requested. This coordination does not convert
the unverified runtime items into reviewed passes.

Limits: runtime dark theme, actual 200% text scaling/400% zoom, live reduced-motion
switching, assistive technologies, real devices/virtual keyboards, all public routes,
every rendered contrast blend and forced timeout/network failure remain unverified.
The available browser controls exposed viewport/visibility without theme or motion
emulation. No universal accessibility conformance or independent peer review of the
final focus correction is claimed.

## 21 November 2026 — Character-only Zeni launcher and greeting bubble

User task: remove the launcher's background and visible Chat with Zeni / How may
I help you labels, retain the supplied receptionist character with its motion,
and show short greetings above her head. This supersedes only the launcher
presentation in the preceding entry; the verified chat-panel layout is retained.

The receptionist owner and Design Checker confirmed source ownership before
implementation and the later public-footer correction. Both remain free of
overlapping edits. Scope: components/chatbot/ChatLauncher.tsx and its CSS Module,
launcher extraction in Chatbot.tsx and Chatbot.module.css,
config/chatbot-receptionist.ts,
public/images/chatbot/zeni-receptionist-animated.webp,
components/layout/Footer.tsx, docs/chatbot.md and this record. No shared tokens,
staff surfaces, saved preferences, API, retrieval, privacy or origin-guard changes.

The floating button now has a transparent background, no visible text or border,
an accessible chat-opening name and visible keyboard focus. The original
receptionist animation retains transparency, all 270 frames, its 8,999ms duration
and looping behavior in a 160px WebP of 1,378,908 bytes, down from the supplied
11,721,474-byte 768px file. The existing 192px, 9,276-byte static image remains the
fallback and dialog avatar. Display sizes use existing spacing tokens: 80px on
desktop and 64px on narrow screens. No extra floating decoration was added.

A token-styled speech bubble cycles Hello!, Welcome to Zion Events Place. and
How may I help you? at six-second intervals. Text uses the body scale and semantic
surface/text/border colors. Each text change has a finite 180ms entry effect;
reduced motion disables it and displays one stable greeting and a static image.
Hover or keyboard focus independently pauses rotation and the character; leaving
one condition cannot override the other. Dismiss greeting and stop animation
removes the bubble and leaves a static, working chat launcher for the page visit.
Opening the dialog, a hidden document or a visible footer suspends animation
without clearing explicit dismissal. The visible footer also hides the optional
bubble. If that removes the focused dismiss button, focus returns to the launcher;
unrelated footer/dialog focus is preserved. An image-load failure uses the static
fallback. The existing native dialog and initial reverse-Tab correction remain.

Live checks used localhost:3001/faq in light styling at desktop 1280x720/800,
320x568 and short-height 320x256. The button had no visible text, a transparent
computed background and zero border; the final animated source loaded at natural
width 160. All three greetings were observed. Hover kept the same greeting and
static source for over 23 seconds; leaving resumed the animated source. Keyboard
focus paused the character with the pointer outside, and the dismiss control had
a visible 2.4px focus outline. Enter opened the dialog at its heading; Escape
restored launcher focus. Keyboard dismissal stopped the greeting/animation across
footer entry/exit and chat reopen. The reduced-motion/hidden-document guards were
inspected in source; those runtime conditions were not reproduced by this browser.

The initial desktop launcher partly obscured Event Policies at the page bottom.
The public footer now reserves two existing space-12 units plus safe-area inset
at every breakpoint. At 1280x800, the final policy link ended at y704.30 and the
launcher button started at y708; the complete link and focus outline were visibly
clear, and sampled points across the link resolved to that link. At 320x568,
the wrapped policy link ended at y471.73 and the launcher began at y492.
Settled footer entry hid the bubble and selected the static character; exit
resumed both only when not manually dismissed. Focus on Terms / Event Policies
was preserved. Entry while the dismiss button owned focus restored the launcher.
The observer does not remove the character or chat-opening action.

The 320px document retained 320px scroll width. The longest greeting fit in a
272px bubble at approximately x18.4/y99.2 in the 320x256 viewport, above the
64px launcher at y180. Both controls stayed reachable. This short-height check
does not substitute for actual text scaling or browser zoom. The viewport override
was reset and only this task's temporary tabs were closed. No real records,
preferences or inquiry submissions were created.

Final-source screenshots under
C:/Users/jerom/.codex/visualizations/2026/11/21/01a1e86c-a06e-7563-ba02-c4eef00d1662/:
zeni-mascot-launcher-desktop.jpg, zeni-mascot-launcher-detail.jpg,
zeni-mascot-launcher-mobile.jpg, zeni-mascot-short-height.jpg,
zeni-mascot-footer-desktop.jpg and zeni-mascot-footer-mobile.jpg.
Still frames show the visual placement; animated/static source selection and
frame metadata were checked separately. Earlier launcher evidence is superseded.

Design Checker's source/screenshot review raised a possible mobile collision.
The owner reproduced it: at 320x568 the long greeting occupied x18.4..290.4,
y411.2..488, covering the slide controls at y452..496; their centers hit the
greeting. The baseline launcher also overlapped the final slide target by 4px.
This was an actionable P2, not a failure of the unrelated hero implementation.
The first unchanged full gate passed exit 0 (outputs/zeni-mascot-verify.log), but
it describes that intermediate source and does not accept the final correction.

The launcher now measures a stable, unmoved dock against visible main-content
controls, with existing space-2 clearance. It first uses the existing 44px target
in crowded space and only lifts it if necessary and space permits. The candidate
also avoids the carousel heading/subtitle. It suppresses the optional greeting
and animation where controls would be obstructed. The unmoved empty dock passes
pointer events through; only its character and visible greeting intercept them.
This prevents the old 64px layout box from blocking a control after compaction.
Hidden greetings retain their
measurable geometry, avoiding show/hide oscillation. Scroll, resize, focus and
greeting ResizeObserver events refresh the check; an obscured focused dismiss
control returns focus only to the launcher. This does not reset explicit stop.
The hero, shared foundations and chat-panel source were preserved.

Corrected initial mobile slide targets all resolved to their own buttons; the
44px launcher occupied y512..556, leaving 16px after the y452..496 control row.
Center and four cardinal interior points on all five visible controls resolved
to their own buttons. Bounding-box corner samples fall outside rounded controls
and were not used as evidence of covered targets. Keyboard
focus revealed the existing Play slides control, expanded that row and retained
full visible focus and usable controls; returning to scrollY=0 kept the launcher
clear. The compact launcher's complete 2.4px keyboard focus outline remained visible.
At 320x540 the 44px candidate moved to y176.4..220.4, above the hero heading
starting at y228.4 and the subtitle at y334.8..411.6; the initial 64px lifted
candidate that touched the subtitle was superseded. The final slide button
activated through Enter. Scrolling to approximately
y142.4 restored the greeting/animation in clear space; Welcome changed to Hello
while the bubble stayed clear. Resize between desktop, 320x568 and 320x256
refreshed placement and preserved the 320px document width. Entry into a collision
while the dismiss control owned focus returned focus to the launcher. Keyboard
dismissal survived collision/clear-space transitions, footer entry/exit and chat
reopen; Enter still opened at the dialog heading and Escape restored the launcher.
After reload at the footer, automatic greeting suspension and static source were
rechecked separately from manual stop. Policies focus remained untouched. Leaving
the footer restored the enabled greeting; reentering while dismiss held focus
returned only that focus to the launcher. Viewport overrides were reset and the
additional temporary review tab was closed.

The original six screenshots were recaptured after the correction. Additional
evidence in the same directory: zeni-mascot-hero-overlap-before.jpg (finding only),
zeni-mascot-hero-pause-focus.jpg, zeni-mascot-hero-controls-mobile.jpg and
zeni-mascot-greeting-mobile-clear.jpg, zeni-mascot-compact-focus.jpg and
zeni-mascot-crowded-height.jpg. The initial mobile launcher frame now shows the
static compact character and suppressed greeting by design. The former lifted
64px frames were replaced; they do not establish acceptance of the final source.

A second source-driven review question exposed a stale candidate during autoplay.
The owner reproduced it at 320x540: after measuring the shorter Prepare slide,
the naturally advancing Answers heading began at y206.8 while the old candidate
still ended at y220.4. The prior compact-source gate passed exit 0 and is retained
as outputs/zeni-mascot-compact-verify.log; it is intermediate evidence only.
zeni-mascot-autoplay-before.jpg records this second finding, not acceptance.

The same scheduled ResizeObserver now also observes the main region, existing
main controls and carousel heading/subtitle. Their changing dimensions refresh
clearance without changing the hero. Cleanup still cancels the frame, disconnects
the observer and removes the scroll/resize/focus listeners. A complete unpaused
cycle at 320x540, with scrollY=0 and no hero hover, observed Understand, Prepare,
Know What Happens Next and Answers with no character/text/control intersections.
The shorter titles used y176.4..220.4 above a heading start of y228.4; the taller
Answers title moved the candidate to y154.8..198.8 above a heading start of y206.8.
Both maintain the existing 8px clearance before the heading. At 320x568 and
scrollY=0, focused Play (95.70px wide) changed to Pause (108.47px) and back; the
44px candidate stayed at y512..556. All five visible controls remained clear at
their center and four cardinal interior points. The observer update did not
reset explicit stop or redirect unrelated focus.

Final observer-source retests passed for dialog heading focus and Escape return,
keyboard dismissal across collision/clear-space/footer/chat changes, footer
disappearance restoring focus only from dismiss, preserved Policies focus and
320px document width. The six base screenshots were recaptured after this final
source correction. Additional final evidence: zeni-mascot-autoplay-answers-final.jpg,
zeni-mascot-autoplay-cycle-final.jpg and zeni-mascot-playback-resize-final.jpg.
The preceding compact-focus/control frames retain the same stable presentation
but predate only the observer extension; they do not establish autoplay behavior.
Two automation locator attempts timed out around reload/focus. Native keyboard
controls and direct read-only DOM measurements recovered the review; the complete
cycle and final state results above were observed afterward. Viewport overrides
were reset and the additional temporary tab was closed.

Design Checker completed read-only source/artifact re-review and closed both
reported mobile clearance findings within the inspected scope. It reviewed the
final observer source, the Answers/cycle screenshots and Pause-width frame, and
found no further actionable source/screenshot issue. Its review confirmed stable
baseline, compact-first placement, empty-dock hit transparency, measurable hidden
greeting/static blocked state, observer cleanup and retained stop/focus/footer
contracts. The complete live cycle and hit probes remain owner-verified evidence,
not its independent replay. Earlier before/prototype frames remain findings only.
No reviewer files, duplicate browser session or verification gate were created.
The requested above/below wording correction was already made before the final
gate. This scoped closure does not accept the unverified runtime items below.

Final app-source npm run format and unchanged npm run verify passed exit 0:
49 design-foundation checks, 753-file client boundary, architecture/hygiene,
strict TypeScript, all 28 tests (7 chatbot, 15 admin, 6 developer), zero-warning
lint and the optimized production build. Logs: outputs/zeni-mascot-final-format.log
and zeni-mascot-final-verify.log. The earlier zeni-mascot-verify.log and
zeni-mascot-compact-verify.log are intermediate-source results, not final acceptance.
The final gate used isolated chatbot output, a 768MB Node heap, one-core affinity
on its own parent and runtime CIRCLE_NODE_TOTAL=2, which the installed Next defaults
resolve to one build worker. All checks/assertions remained unchanged. The parent
affinity was restored; no shared configuration or unrelated runtime was changed.

Generated preview type metadata was validated as the only metadata change and
restored. tsconfig.json and next-env.d.ts match the task's pre-build snapshots.
All seven recorded app/asset hashes are unchanged from before the successful
final gate. Post-cleanup global npm run format:check and npm run typecheck passed
exit 0 (outputs/zeni-mascot-final-checks.log). The final verified scope, screenshots,
closed findings, actual gate/cleanup results and remaining runtime limits were
sent to the existing Design Checker and receptionist chatbot chats. This records
delivery of the handoff, not a further independent live review or deployment
approval. Source ownership is released; no additional feature work was requested.

Design Checker subsequently checked the final gate/cleanup receipts and
independently matched all seven recorded app/asset hashes to current files. It
confirmed the reported check totals and kept both clearance findings closed
within the corrected source/artifact scope. This adds independent receipt/hash
verification, not a live replay of the owner's browser checks. No further findings,
implementation requests or deployment approval were issued; the limits below remain.

Limits: actual 200% text scaling/400% zoom, runtime dark theme and reduced-motion
switching, screen readers, real devices/virtual keyboards and nonzero safe-area
insets remain unverified. The IAB background-tab attempt kept document.hidden
false, so hidden-tab suspension is source-reviewed only. Unsupported
observer behavior, every public route/contrast blend, image/network
failure and all chat reply states were not replayed for this launcher-only
change. The chat panel's prior state checks remain historical evidence; the new
opening/closing/focus checks above apply to this final launcher. No universal
accessibility conformance or deployment approval is claimed.

## 22 November 2026 — Zeni conversation layout and smaller window

The user asked for a cleaner conversation layout, fewer visible notes, profile
avatars on both sides, a reply bubble, and dismissal by clicking the page outside
the window. The user then requested a slightly narrower and shorter window.
Client panel developer coordinated the presentation handoff with the receptionist
owner, who retained the server workflow and arranged one integrated gate.

Chatbot.tsx and Chatbot.module.css now give the native modal an inline identity
header, a scrolling transcript and a fixed composer at standard viewport heights.
ChatAvatar.tsx and ChatMessage.tsx use the existing Zeni portrait and a generic
visitor silhouette beside labeled, aligned reply bubbles. A three-dot bubble
appears during real requests and presents a spoken status. Its finite animation
uses the shared timing tokens and is disabled by reduced motion. Sources share
one expandable list with their original excerpts and links. ConversationDetails.tsx
places general information behind About this chat and keeps saved request details
available when relevant. It labels stale results, preserves the qualification that
saved results are not a new availability check, and shows a returned reference
when present. Recovery, consent and persistent errors remain visible as needed.
The header refresh button was removed. The contextual Forget saved details action
still clears saved conversation details and explains its scope.

A backdrop click closes the modal when both the press and click are outside its
bounds. It restores launcher focus and keeps the current draft and conversation.
The open/restore/send/clear function syntax trees match the workflow baseline
after normalizing formatting. Launcher, footer, receptionist configuration and
both supplied asset hashes matched their pre-redesign snapshots.

The desktop cap decreased from 480 × 672 to 448 × 624 CSS pixels at default text
size. Narrow screens gain a small edge inset. At 320 × 568 the measured panel
was 290.4 × 536 and the document remained 320 pixels wide. With a 600-character
draft and a 96-pixel composer, panel client/scroll widths were 289/289 and
transcript widths were 283/283. At 320 × 256 the panel measured 290.4 × 224 and
keyboard focus scrolled to the composer. Short-height testing is distinct from
actual 400% browser zoom.

Client preview checks at 1280 and 320 pixels covered opening, reply pending and
success, expandable sources, readable avatars and sender labels, long drafts,
Shift+Enter newline, Enter send, empty/busy send disablement, initial reverse
Tab, focus wrap, Escape, inside/backdrop clicks and draft restoration on reopen.
About this chat, Contact and Forget were keyboard reachable. An isolated origin
rejection produced an associated persistent alert and retained the editable
draft. Preview tests used a disposable fixture. The focused UI lint, formatting
and strict type checks passed before the size adjustment, and the final CSS
format check passed. The integrated verification receipt is recorded separately
from these focused checks.

Evidence under
C:/Users/jerom/.codex/visualizations/2026/11/22/01a1e86c-a06e-7563-ba02-c4eef00d1662/chat-window-redesign/:
desktop-compact.jpg, desktop-compact-conversation.jpg, mobile-compact.jpg,
mobile-compact-draft.jpg and short-compact.jpg show the resized panel. The reply
and error frames from earlier in the redesign predate the final size adjustment.
Viewport override was reset and the client test tabs were closed. Design Checker
reviewed the compact source and screenshots and identified an incomplete primary
visiting-hours reply. The receptionist owner restored Sunday hours and the
appointment condition in the main reply and added a regression assertion.

The receptionist owner's first stable 32-pixel root-font emulation at 320 pixels
wide exposed vertical clipping of the enlarged header, transcript and composer.
Chatbot.module.css now retains a usable transcript row and allows outer scrolling
when needed. Narrow header spacing adapts to the viewport and retains a minimum
44-pixel close target. The corrected panel retained a 227-pixel transcript, and
the owner used pointer scrolling to reach the header from the composer. The
320 × 200 short-height composer, light and dark styling, static reduced-motion
typing dots, and full primary visiting-hours reply also passed. See
outputs/receptionist-layout-checks.json and receptionist-layout-browser.log.
The scaled whole document still reaches 640 pixels wide due to the shared minimum
width, recorded separately above. Actual browser zoom, assistive technology and
real mobile devices remain outside the sampled preview checks.

The receptionist owner's integrated formatter and `npm run verify` completed
with exit 0 on the final compact source. The gate covered 49 design checks, the
798-file public boundary check, architecture and hygiene, strict TypeScript, all
75 tests, lint and the production build. See
`outputs/receptionist-workflow-final-format.log` and
`outputs/receptionist-workflow-final-verify.log`. The client owner observed the
gate's process exit, restored the build-generated TypeScript metadata to the
original snapshots, and matched all five tested UI file hashes. Design Checker
received the final layout evidence. It subsequently completed a read-only
source/artifact review and closed the enlarged-text panel clipping and incomplete
visiting-hours findings for the corrected source and supplied final evidence.
It checked the frozen CSS hash, the 227-pixel transcript, 502/1095-pixel outer
scroll, 270/270-pixel horizontal bounds, and the non-textarea wheel receipt that
moved outer scroll from 467 to 0. Final desktop/mobile frames show Tuesday–Saturday,
Sunday and the appointment condition in the primary reply. The reviewer also
checked the gate receipt and independently matched all 41 recorded final source
hashes. The live browser interactions remain owner-executed evidence, not an
independent replay. The shared 20rem root-minimum full-page reflow finding above
remains open. Native text scaling/zoom, screen readers, physical devices and the
other recorded runtime limits are not established by this scoped review.

## 22 November 2026 — Book Now in client navigation

The user requested moving Book Now out of the FAQ help card and into the bottom
of the client sidebar. The attached reference then clarified that it should be a
separate outlined action anchored at the very bottom, with a right arrow.
components/layout/Navbar.tsx now keeps the page links in the scrollable region and
places the existing /booking destination in a fixed bottom action region. The
matching link was removed from app/faq/_components/FAQClient.tsx. Existing menu
typography, colors, focus treatment and closing behavior are reused. The booking
destination currently shows its existing Coming Soon page.

Live checks on the existing local development server at 1280x800 and 320x568
confirmed the removal and final bottom placement. At 320px, the menu measured
276/276px client/scroll width and the document remained 320px wide. The final
action measured 244.4 × 49.9px and ended 24px above the viewport bottom. The page
link region scrolled independently; at its bottom, FAQ remained fully visible with
a 44px target above the action. Book Now had a visible 2.4px focus outline. Tab
from FAQ reached Book Now and the following Tab wrapped to Close. Enter reached
/booking, closed the menu, and the reopened link reported aria-current=page.
Escape restored focus to the menu toggle. Screenshots:
outputs/book-now-nav/mobile.jpg and bottom-mobile.jpg. The temporary viewport was
reset and test tab closed. Native zoom/text scaling, runtime dark theme,
reduced-motion switching, screen readers and physical devices were not retested
for this link relocation. The menu retains its existing fixed light palette and
motion behavior.

The user explicitly suspended cross-chat coordination for this update to conserve
tokens, so no other chats were contacted and no independent review is claimed.
The final `npm run format` and unchanged `npm run verify` passed with exit 0. This
includes 49 foundation checks, the 814-file public boundary, architecture and
hygiene checks, strict types, all 75 tests, zero-warning lint and the production
build. Receipts are in outputs/book-now-nav/final-format.log and final-verify.log.
The isolated build's generated TypeScript metadata changes were
checked and restored to the pre-task snapshots. No application source changed
after the successful final gate.

## 23 November 2026 — Stable receptionist launcher and tighter client footer

The user reported that the receptionist greeting disappeared while scrolling
the client panel and asked that the launcher keep the same position, size and
orientation throughout page scrolling. They also asked to reduce the excessive
empty footer space shown in the supplied image and video. The disappearing
greeting was caused by a footer `IntersectionObserver` in
components/chatbot/ChatLauncher.tsx that deliberately removed the bubble when
the footer entered the viewport. That scroll-dependent visibility and geometry
logic was removed. The fixed launcher now stays 80 × 80 pixels at the desktop
bottom-right position and 44 × 44 pixels at the narrow-screen upper-right
position. Its greeting remains present during scrolling, while the existing
manual stop control, static fallback, hidden-document suspension, open-dialog
suspension, hover/focus pause and reduced-motion behavior remain available.
Rotating greetings stay outside live announcements. The 44 × 44 dismiss control
returns focus to the named launcher, and the launcher continues to open the
existing chat dialog.

components/chatbot/ChatLauncher.module.css uses the existing semantic chat
colors, typography, spacing, focus treatment and motion tokens. The greeting is
compact, readable and does not intercept page pointer input outside its dismiss
control. components/layout/Footer.tsx reduces bottom padding from the previous
96-pixel launcher reservation to 8 pixels plus the safe-area inset. The legal
bar reserves horizontal room for the fixed desktop launcher instead of adding a
large empty strip, preserving the existing Terms and Event Policies links.

Live checks on the existing FAQ development page covered 1280 × 800,
320 × 568 and 320 × 256. At desktop, the launcher remained at
x 1178.4/y 708 with an 80 × 80 box and the greeting remained at
x 1150.375/y 654.4 with a 100.025 × 45.6 box at both scrollY 0 and the
scrollY 1309.6 footer position. At 320 pixels, the launcher remained at
x 254.4/y 152 with a 44 × 44 box and the greeting remained at
x 198.375/y 98.4 with a 100.025 × 45.6 box at both scrollY 0 and the
scrollY 2955.2 footer position. The short-height viewport retained the same
geometry. Desktop document overflow measured zero; the narrow page retained its
existing 320-pixel minimum against a 314-pixel scrollbar-reduced client width.
The follow-up refinements restored the legal links to their reference alignment,
kept 48 pixels of horizontal clearance from the launcher and reduced the desktop
footer from 275.6 to 251.6 pixels high. The 320-pixel footer decreased from
799.3 to 775.3 pixels high. The launcher was raised 8 pixels while preserving its
fixed geometry: desktop x 1178.4/y 700 at 80 × 80 and mobile x 254.4/y 144 at
44 × 44. Its legal links remained fully readable and ended before the launcher.
Evidence is saved as outputs/footer-chatbot-stability/desktop-footer-refined.png
and mobile-footer-refined.png. Keyboard checks covered the
dismiss action and focus return, dialog opening, Escape closing and launcher
focus restoration. The attached MP4 could not be decoded by the locally
available media tooling or opened through the browser file policy, but the
reported behavior and its exact source condition were reproduced on the live
page.

The user reiterated that no further chats should be contacted for this client
update, so no additional cross-chat messages or independent final review were
requested after that instruction. Native 200% text scaling/400% zoom, runtime
theme switching, screen readers, physical devices and nonzero safe-area hardware
remain unverified. The existing shared 20rem root-minimum reflow finding remains
open and is not changed by this launcher/footer correction.

## 2026-12-03 repository structure review

- Split the former admin service into server-only queries and command workflows under `services/admin/`. The admin routes and Zena use those entry points for the existing operations.
- Moved booking options and form state into private modules alongside `BookingJourneyClient.tsx`. Moved the three live payment QR images under `public/images/booking/payment-qr/` and removed six source modules after checking imports and runtime conventions.
- Reconciled the README and architecture guide with the active public, staff, developer, and receptionist surfaces. The test command now discovers colocated suites and keeps the retired-route guard in front of them.
- Retained nine videos without static source references. Their public URLs may still be used by published content or external links, and this review could only verify repository references.
- Browser smoke testing confirmed Venue Only and 120 guests from a booking link, keyboard activation of Step 2, and a 320-pixel document at a 320-pixel viewport. The ocular visit and inquiry modes also opened by keyboard, and tab navigation showed a visible focus outline. The booking, home, gallery, admin, and developer routes loaded locally. All three QR asset URLs returned HTTP 200 and matched the original Git blobs.
- `npm run verify` passed formatting, 49 design assertions, client boundaries, repository hygiene, strict TypeScript, 146 tests from 27 files with none skipped, lint, and the production build.
- The change introduced no typography, palette, layout, or motion rules. The smoke test covered initial booking state and guest selection. It did not exercise production booking or payment submissions, authenticated UI sessions, live n8n, alternate themes, reduced motion, native text scaling, or assistive technologies.
