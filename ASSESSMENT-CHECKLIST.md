# Incubyte assessment checklist and implementation plan

Source: [Original Incubyte assessment PDF](assessment/Incubyte_Assessment.pdf.pdf). The [final audit](test-reports/phase-5-final-audit.md) and [test report](test-reports/phase-5-final-test-report.md) record checks against all four pages. The attribution audit covers six published commits through `8da490e`. The separate seventh commit records the evidence and audit corrections.

Of 36 mandatory assessment rows, 30 are complete, 5 partial and 1 missing. The five additional project checks are complete. Optional deployment was outside scope. These 42 rows are the project’s mapping of the assessment and acceptance checks.

## Original assessment requirements

### Page 1 — Objective and REST API

| Status | Requirement | Implementation and API | Verification and user interface |
| --- | --- | --- | --- |
| Complete | Design, build, and test a full-stack event ticket booking system | Express API and React SPA in one fresh npm workspace | Run the registration, event, booking, cancellation, and admin journeys end to end |
| Complete | Use an approved backend stack and persistent database | `backend/src/app.ts`, `backend/src/server.ts`, `backend/src/config/database.ts`. Select Node.js, TypeScript, Express, MongoDB, and Mongoose from the permitted options. | Run API integration tests against a dedicated persistent MongoDB database and check data across an app restart |
| Complete | Register, log in, and secure protected endpoints with tokens | `backend/src/auth/`, `backend/src/middleware/`. `POST /api/auth/register` and `POST /api/auth/login`. | `backend/tests/auth.test.ts` and `backend/tests/authorization.test.ts` cover credentials, duplicate accounts, password hashing, token issuance and rejection, and role enforcement. `frontend/src/pages/AuthPage.tsx` provides both forms. |
| Complete | Create an event, admin only | `backend/src/events/`. `POST /api/events`. | `events.test.ts` covers admin success, authentication, authorization, and field validation. Admin event form. |
| Complete | List all upcoming events with authentication | `backend/src/events/`. `GET /api/events`. | `events.test.ts` covers unauthenticated access and upcoming-only results. Event dashboard. |
| Complete | Search by name, venue, category, date range, or price range with authentication | `backend/src/events/`. `GET /api/events/search`. | `events.test.ts` covers name and venue matching, each filter, combined filters, range boundaries, and invalid ranges. Dashboard search and filters. |
| Complete | Update an event, admin only | `backend/src/events/`. `PUT /api/events/:id`. | `events.test.ts` covers updates, validation, ownership of admin privileges, duplicate codes, invalid IDs, and missing records. Admin edit form. |
| Complete | Delete an event, admin only | `backend/src/events/`. `DELETE /api/events/:id`. | `events.test.ts` covers removal from discovery and further booking, authorization, and existing booking history. Admin delete action. |
| Complete | Book tickets and decrease available seats | `backend/src/bookings/`. `POST /api/events/:id/book` with `{ "tickets": 2 }`. | `bookings.test.ts` verifies the returned record and persisted seat count. Event card and booking form. |
| Complete | Add seats, admin only | `backend/src/events/`. `POST /api/events/:id/add-seats` with `{ "seats": 50 }`. | `events.test.ts` checks seat increases, validation, and role enforcement. Admin add-seats form. |
| Complete | View the authenticated user's bookings | `backend/src/bookings/`. `GET /api/bookings/me`. | `bookings.test.ts` checks user isolation and retrieval of confirmed and cancelled records. My Bookings page. |
| Complete | Cancel an owned booking | `backend/src/bookings/`. `POST /api/bookings/:id/cancel`. | `bookings.test.ts` checks ownership and eligibility. My Bookings cancel action. |
| Complete | Each event has a unique ID, unique code, name, venue, category, date and time, ticket price, and available seats | `backend/src/events/event.model.ts` and event request validation. MongoDB-generated ID and a unique index on event code. | `events.test.ts` checks required fields and persistence. Dashboard cards and admin forms display or edit the corresponding fields. |

### Page 2 — Business rules and frontend

| Status | Requirement | Implementation and API | Verification and user interface |
| --- | --- | --- | --- |
| Complete | Reject duplicate codes on create and update with a clear error | Event validation and unique index preserve uniqueness under concurrent requests. Map duplicate-key errors to HTTP 409. | `events.test.ts` covers duplicate create and update and verifies the original record. Admin form displays the conflict. |
| Complete | Require a whole ticket count of at least one and at most the available seats. Invalid requests preserve inventory and return a clear error. | Strict body validation and conditional seat decrement in the booking service. | `bookings.test.ts` covers zero, negative, fractional, string, missing, and excessive quantities, along with seat and booking counts after rejection. Booking form displays errors. |
| Complete | Reject booking once the event starts | Match only events whose start is later than MongoDB's current time in the database write. | `bookings.test.ts` checks rejection for an event that has just started. Event cards disable booking at or after the start. |
| Complete | Store user, event, quantity, total at booking price, booking time, and confirmed or cancelled status | `backend/src/bookings/booking.model.ts`. Persist price and total in integer minor units and keep the original total after event price updates. | `bookings.test.ts` checks persisted fields, totals, and price changes. Confirmation and My Bookings display the stored total. |
| Complete | Only the owner can cancel, only before start, exactly once. Restore seats and mark the record cancelled. | Booking cancellation transaction matches owner and confirmed status, checks the event start, and restores seats in the same transaction. | `bookings.test.ts` covers ownership, started events, restored inventory, and sequential and concurrent repeat requests. |
| Complete | Build a modern, responsive React SPA using HTML5, CSS3, and Tailwind | `frontend/src/`, with semantic forms, reusable components, and shared styling. | Vitest and React Testing Library cover workflows. Browser QA checks desktop, tablet, mobile, keyboard access, and loading, empty, and error states. |
| Complete | Provide registration and login forms | `AuthPage.tsx` calls both auth endpoints via a shared API client. | `AuthPage.test.tsx` covers validation, successful submission, and API errors. |
| Complete | Show all upcoming events and provide search and filtering | `EventsPage.tsx` calls the protected listing/search endpoints and renders event information. | `EventsPage.test.tsx` covers listing, name and venue search, category/date/price controls, and request results. |
| Complete | Provide a Book button that opens a quantity selection and is disabled for sold-out or started events | `EventCard.tsx`, `BookingForm.tsx`. | `BookingFlow.test.tsx` covers disabled buttons, validation, total display, booking success, and refreshed inventory. |
| Complete | Provide My Bookings and offer cancellation only on eligible bookings | `BookingsPage.tsx`. | `BookingsPage.test.tsx` checks both statuses, cancellation eligibility, user feedback, and refreshing after cancellation. |
| Complete | Provide admin UI to add, edit, delete, and add seats | `AdminPage.tsx` and reusable event forms. | `AdminPage.test.tsx` checks the role guard and the admin forms and actions. Chrome exercised all four mutations using a temporary admin account in the dedicated Atlas test database. |
| Partial | Demonstrate meaningful, high-coverage TDD, especially backend Red–Green–Refactor | The Phase 3 and 4 reports record failing tests, passing implementations and refactoring. | The six reviewed commits group tests with implementation. They cannot independently demonstrate every Red–Green–Refactor cycle. |
| Complete | Write readable, maintainable, documented code with clear naming and appropriate SOLID practices | Keep modules organized by domain with small request handlers and business logic in services. | Review code and run linting, type checks, tests, and builds. |

### Pages 3–4 — Process, AI transparency, and submission

| Status | Requirement | Evidence |
| --- | --- | --- |
| Partial | Use Git and commit frequently with descriptive messages | Six descriptive commits cover setup, the API, the SPA and three documentation updates. The backend and frontend commits each group substantial changes. The seventh commit adds evidence and corrections. |
| Partial | Co-author every commit that used AI, including tests, debugging, and scaffolding | Commits 1–3 credit Codex, 4–5 credit Codex and ChatGPT, and corrected commit 6 credits ChatGPT alone. Git recognizes eight trailers in those six commits. The first five use one empty line before the trailers. The PDF requests two. Commit 6 and the separate evidence update credit their respective tools with two empty lines. [Attribution audit](test-reports/phase-5-final-audit.md#commit-attribution) |
| Complete | Include a detailed README section titled exactly `My AI Usage` | README records ChatGPT, Codex, the ImageGen interaction, observed testing, manual work, and the author's own supplied reflection. |
| Partial | Be prepared to discuss how AI was used effectively and responsibly at interview | The author's reflection is documented. Personal interview preparation remains the author's responsibility. |
| Complete | Provide a comprehensive README with project explanation, local setup for both apps, screenshots, and AI section | README covers architecture, installation, Atlas, security, tests, ten screenshot links, and the completed My AI Usage section. |
| Complete | Provide an actual test report | The Phase 3, Phase 4, and final reports record executed commands, test outcomes, coverage, and browser evidence. |
| Missing | Include every complete AI conversation under root `prompts/` or via public share links | The [inventory](prompts/INVENTORY.md) covers one Codex thread and one ChatGPT conversation. Codex recovery stops before the end of the work. The ChatGPT link returned HTTP 503 in an earlier Incognito check and HTTP 404 in the signed-out recheck. No complete ChatGPT export is supplied. |
| Partial | Fresh repository with the first commit dated after assessment receipt | The recovery shows the PDF and no Git repository on 11 December, followed by initialization. The root commit `c9d69e8` dates to 12 December 2026 at 02:45:11 IST. The external receipt date has not been independently checked. |
| Complete | Submit original work | The initial workspace contained the PDF and empty tooling folders. The implementation originated here, with documented provenance for the generated image. |
| Complete | Submit a public GitHub repository link or Git bundle | Public repository published: https://github.com/Fazlur2053/Incubyte-Event-Ticket-Booking. The `main` branch was pushed and tracks `origin/main`. |
| Not applicable | Submit a live deployment link for bonus credit | The assessment identifies deployment as a bonus. It is outside this submission audit. |

### Additional user requirements and acceptance checks

| Status | Requirement | Verification |
| --- | --- | --- |
| Complete | Reject invalid IDs, missing records, malformed input, duplicates, expired credentials, and unauthorized roles with appropriate statuses. Handle database failures without exposing internals. | Test central error mapping, validation, and API response shapes in backend integration tests. |
| Complete | Prevent overselling, partial booking writes, and partial cancellations | Run concurrent Supertest API requests against a persistent replica set and assert final inventory and booking records. Exercise a transaction failure and verify rollback. |
| Complete | Validate date/time consistently | Require offset-bearing ISO timestamps, store UTC, and use a consistent display timezone and date-filter conversion. Test date, price, and start-time boundaries. |
| Complete | Secure credentials and role assignment | bcrypt password storage, expiring JWTs, explicit public registration fields, trusted admin provisioning, environment validation, placeholder-only `.env.example`, and `.gitignore` coverage. |
| Complete | Verify integrated user journeys and responsive design | Phase 5 repeated the complete journeys using Chrome and Edge at 1440, 768, and 390 CSS px against the scoped Atlas test database. Ten Chrome captures are included. |

## Architecture and folders

Use npm workspaces with a single lockfile. The backend uses Express and TypeScript with Mongoose. The frontend uses Vite, React, TypeScript, Tailwind, React Router, and a shared Fetch-based client. Use Jest and Supertest for backend integration tests and Vitest and React Testing Library for the SPA.

```text
backend/
  src/{auth,events,bookings,config,middleware}/
  tests/
  .env.example
frontend/
  src/{api,auth,components,pages,test}/
assessment/
prompts/
screenshots/
test-reports/
README.md
```
