# Incubyte Event Ticket Booking System

Afterlight is a full-stack ticket booking application for the Incubyte TDD assessment. Users can register, discover upcoming events, book available seats, and manage their bookings. Admins manage events and ticket inventory.

The main engineering objective is to keep reservations, seat counts, and booking history consistent when multiple users compete for the same tickets or retry a cancellation. MongoDB transactions keep inventory and booking updates together.

## Features

- Registration and sign-in, with protected event discovery and booking history.
- Upcoming events searchable by name, venue, category, date range, and price range.
- Ticket quantity selection, live total, sold-out and started event states, and booking confirmation.
- Booking history with original totals and cancellation confirmation for eligible bookings.
- Admin event creation, updates, archiving, and seat additions.
- Responsive layouts with loading, empty, and error states.

## Technology and architecture

| Layer          | Technology                                                                     |
| -------------- | ------------------------------------------------------------------------------ |
| Frontend       | React, TypeScript, Vite, React Router, Tailwind CSS                            |
| Backend        | Node.js, Express, TypeScript, Mongoose                                         |
| Persistence    | MongoDB Atlas replica set                                                      |
| Authentication | JWT bearer tokens and bcrypt password hashes                                   |
| Testing        | Jest, Supertest, Vitest, React Testing Library, and local browser verification |

The browser sends JSON to `/api`. The Vite development proxy forwards those requests to Express. Express validates input and authorization before its domain modules use Mongoose to read or write Atlas. Automated integration tests use a separate database and database user.

```mermaid
flowchart LR
    Browser["React browser app"] -->|"/api through the Vite proxy"| API["Express REST API"]
    API -->|"Mongoose queries and transactions"| Dev["Atlas · event_ticket_dev"]
    Tests["Integration tests and browser QA"] --> TestAPI["Test Express instance"]
    TestAPI -->|"Scoped test account"| TestDB["Atlas · event_ticket_test"]
```

| Collection | Data                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`    | Name, unique normalized email, bcrypt hash, and stored role                                                                                       |
| `events`   | Unique normalized event code, name, venue, category, start time, ticket price in minor units, available and reserved seats, and archive timestamp |
| `bookings` | User and event IDs, quantity, unit price and total at booking time, status, and booking and cancellation timestamps                               |

```text
assessment/      Original Incubyte PDF
backend/
  src/           API, middleware, and domain modules
  tests/         Jest and Supertest tests
  scripts/       Database verification and admin provisioning
frontend/
  src/           React pages, shared components, API client, and Vitest tests
  public/        Venue image
prompts/         AI conversation inventory and derived Codex transcripts
screenshots/     Captures of the working application
test-reports/    Test results, TDD evidence, final audit, and proposed commit plan
```

## Local setup

Install Git, npm, and Node.js 22.13 or later in the 22.x line, or Node.js 24 or later. Use a MongoDB Atlas replica-set deployment. The workspace has a single lockfile. From the repository root, install both applications.

```powershell
npm.cmd ci
if (!(Test-Path backend/.env)) {
  Copy-Item -LiteralPath backend/.env.example -Destination backend/.env
}
```

On macOS, Linux, or shells that use the npm executable directly, use `npm` in place of `npm.cmd`.

In Atlas, add your machine's public IP to the project access list. Use separate database users with `readWrite` scoped to their own databases. Put each connection string in the private `backend/.env`. Keep `backend/.env.example` as a template. [Atlas setup and workspace commands](SETUP.md)

```dotenv
PORT=3001
JWT_SECRET=
MONGODB_URI=
MONGODB_DB_NAME=event_ticket_dev
TEST_MONGODB_URI=
TEST_MONGODB_DB_NAME=event_ticket_test
```

Set `JWT_SECRET` to a locally generated random secret of at least 32 bytes. Set `MONGODB_URI` and `TEST_MONGODB_URI` to the separate development and test connection strings. Keep the default API port for the supplied Vite proxy.

Verify the database connections, then start the backend in one terminal and the frontend in another.

```powershell
npm.cmd run verify:db
npm.cmd run dev:backend
```

```powershell
npm.cmd run dev:frontend
```

Open [the local frontend](http://localhost:5173). Express listens on `127.0.0.1:3001` with the default configuration.

Registration creates a regular user. To exercise admin workflows locally, first register an account, then grant it the admin role using the development database command below. Sign in again to refresh the interface with the new role.

```powershell
npm.cmd run build -w backend
npm.cmd run promote-admin -w backend -- account@example.com
```

## Authentication and booking behavior

Sign-in and registration issue a one-hour JWT. The SPA keeps the session in browser session storage and clears it on sign-out, expiry, or rejection by a protected API. The API verifies the token and looks up the current role in MongoDB before authorizing a protected action.

Only positive whole-number quantities up to the available inventory can be booked, and only before an event starts. A successful booking deducts seats and stores its original unit price and total. A later event price update leaves that total intact. Only the owner can cancel a confirmed booking before the event starts. A successful cancellation restores its seats exactly once. Archiving removes an event from discovery and booking while retaining its history.

All 11 endpoints, request fields, status codes, and response formats are documented in the [backend API contract](backend/API.md).

## Tests

Backend integration tests require access to `event_ticket_test`. The frontend tests simulate HTTP responses. The final browser run used the real API backed by the scoped test account.

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run format:check
```

```powershell
npm.cmd test -w backend -- --coverage --roots=tests --roots=src --collectCoverageFrom=src/**/*.ts --coverageReporters=text --coverageReporters=html
npm.cmd test -w frontend -- --coverage
```

See the [final test report](test-reports/phase-5-final-test-report.md), [assessment audit](test-reports/phase-5-final-audit.md), [backend TDD evidence](test-reports/backend-phase-3.md), and [frontend TDD evidence](test-reports/frontend-phase-4.md).

## Screenshots

These captures show the real application running against temporary data in the Atlas test database.

![Upcoming events with search and filters and event cards](screenshots/03-upcoming-events.png)

| Journey        | Captures                                                                                                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accounts       | [Sign in](screenshots/01-login.png) · [Registration](screenshots/02-registration.png)                                                                                           |
| Discovery      | [Upcoming events](screenshots/03-upcoming-events.png) · [Search results](screenshots/04-event-search.png) · [Mobile layout](screenshots/10-mobile-events.png)                   |
| Reservations   | [Ticket quantity and total](screenshots/05-ticket-booking.png) · [My Bookings](screenshots/06-my-bookings.png) · [Cancellation confirmation](screenshots/07-cancel-booking.png) |
| Administration | [Admin dashboard](screenshots/08-admin-dashboard.png) · [Edit event](screenshots/09-edit-event.png)                                                                             |

## Known limitations

- The app manages general-admission seat counts. It does not process payments or assign seats.
- The UI displays amounts in INR and dates in the viewer's timezone. The API returns numeric prices without a currency field and stores event instants in UTC.
- The admin dashboard lists upcoming events. Archived events remain available through booking history.

## My AI Usage

I used ChatGPT to understand the assessment, discuss architecture and implementation decisions, plan the phases, prepare prompts, work through Atlas setup and connection strings, debug problems, and review the implementation reports.

OpenAI Codex inspected the workspace and assessment, helped design the architecture, implemented tests and application code, diagnosed failures, ran regression and browser checks, and prepared documentation. Built-in OpenAI ImageGen created the concert venue image during the Codex conversation. Its exact prompt is included in the [frontend test report](test-reports/frontend-phase-4.md#image-provenance).

Review checkpoints included reading the PDF against the checklist, inspecting code and API contracts, running tests before implementation in the recorded TDD increments, and rerunning coverage, Atlas integration, static checks, and browser workflows. The phase reports record the observed failures and passing results.

I set up the Atlas project and cluster, configured separate database users with read/write access for development and tests, and set the IP access list and environment variables. I checked that Git ignored `backend/.env`, checked the repository status, and configured my author identity. At each phase I reviewed the structure, checklist, requirements, implementation results, and test reports. I reviewed the reported authentication, booking, cancellation, concurrency, and database isolation tests and used the verification reports to understand how the frontend and backend worked together.

AI helped me break a large assessment into manageable phases and learn how to structure a full-stack application, design REST APIs, and follow Red–Green–Refactor. The booking work showed me how transactions protect against overselling. I also learned why test databases, secret handling, meaningful assertions, and honest Git history matter. I used ChatGPT for guidance and explanations and Codex for implementation and testing in the repository. The process taught me to review generated code and verify results before relying on them. I want to keep improving at debugging, reviewing, and explaining the implementation independently.

### Conversation records and attribution

I used [one ChatGPT conversation](https://chatgpt.com/share/6b1c61c8-3f78-83ee-b530-7a3175a67536) throughout the assessment. I could access it while signed in. An earlier Incognito check returned HTTP 503. A signed-out request on 12 December returned HTTP 404. The [privacy-redacted JSON](prompts/chatgpt-incubyte-assessment-conversation.json) comes from my ChatGPT data export. Its recorded update time is 12 December 2026 at 02:02 IST, before the later Git corrections. This historical record may omit subsequent exchanges. It does not establish full assessment compliance.

The [Codex recovery](prompts/codex-complete-conversation.md) covers 90 messages, 395 tool interactions and 16 image occurrences. The [saved message records](prompts/codex-saved-messages.jsonl) cover the same conversation through the later submission request, with 23 user and 79 assistant messages. These overlapping snapshots omit later activity. The [inventory](prompts/INVENTORY.md) documents privacy redactions, source truncation, two pasted prompts and why raw runtime logs remain private. **The complete AI conversation-history requirement remains outstanding.**

The [attribution audit](test-reports/phase-5-final-audit.md#commit-attribution) records the six reviewed commits and the separate evidence update. ChatGPT helped prepare the five documentation edits in the sixth commit. Its corrected message credits ChatGPT alone. The first five commits retain one blank line before their trailer blocks. The assessment requests two.

### Testing and Verification

ChatGPT provided planning, technical explanations, debugging guidance, and testing guidance. Codex assisted with code implementation. I ran the following automated checks and performed the manual browser verification myself. The [test report](test-reports/phase-5-final-test-report.md) also records a separate Codex rerun on 12 December 2026.

**Automated checks**

- All 67 backend tests passed across 8 test suites.
- All 22 frontend tests passed across 6 test files.
- TypeScript type checking passed for both the backend and frontend.
- ESLint passed without reported errors.
- All files matched by Prettier passed the formatting check.
- The backend TypeScript production build and frontend Vite production build succeeded.

**Database verification**

Both the development and test databases passed replica set, transaction commit, and transaction rollback checks.

**Manual browser testing**

- I signed in as an administrator and verified authorization.
- I created an event and verified that it appeared in event discovery.
- I booked two tickets for a total of ₹1,000 and verified the booking in My Bookings.
- I cancelled the booking and confirmed that the available seat count returned from 8 to 10.
