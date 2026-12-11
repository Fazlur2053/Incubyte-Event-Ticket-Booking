# Phase 4 frontend test report

Verified on 11 December 2026. Vitest and React Testing Library simulate HTTP responses at the Fetch boundary. Chrome verification exercised the Vite build and the unchanged Express API against the separately authorized Atlas `event_ticket_test` database.

## Red, green, and refactor

| Increment | Test files written first | Observed RED | Observed GREEN and refactor |
| --- | --- | --- | --- |
| Authentication and routing | `AuthPage.test.tsx` | All 4 assertions failed on the original shell because authentication forms and protected routing were absent. A JSX extension issue in the test helper was corrected before measuring RED. | The 4 tests and existing shell test passed. Moved token handling into a shared context and removed duplicate navigation. Assertions still require the intended route to become active. |
| Event listing and filters | `EventsPage.test.tsx` | All 4 tests failed because the events route had no feature UI. | All 4 passed. Reused the Fetch client and resource hook for loading, aborting stale requests, retry, empty results, and invalid sessions. |
| Event details and booking | `BookingFlow.test.tsx` | All 3 tests failed because event cards had no booking controls. | All 3 passed. Reused the dialog and price formatter. A full rerun caught a refresh timing failure, resolved by disabling booking while inventory refreshes after a conflict. |
| Booking history and cancellation | `BookingsPage.test.tsx` | All 4 tests failed because My Bookings was missing. | All 4 passed. Reused the resource hook and dialog. History uses the original booking total and the API's cancellation eligibility. |
| Admin event management | `AdminPage.test.tsx` | All 4 tests failed because the admin route was absent. | All 4 passed. Create and edit share a form. Updates send changed fields, so editing an event name preserves its current seat count. |
| Conflict and loading recovery | Added cases in `AdminPage.test.tsx` and `BookingsPage.test.tsx` | Two tests failed. An initial list error disabled creation and a cancelled booking could be resubmitted during a refresh. | Both passed. Creating an event retries a failed list, and confirmation waits for current booking data. The complete coverage run finished with 22 passing tests. |

## Final automated results

| Check | Result |
| --- | --- |
| `npm.cmd test -w frontend -- --coverage` | 6 files, 22 passed, 0 failed. |
| `npm.cmd test` | 66 backend tests across 8 suites and 22 frontend tests across 6 files passed. |
| V8 frontend coverage | 88.41% statements, 82.98% branches, 91.34% functions, 92.95% lines. |
| Coverage by area | API client and resources 90.32% lines. Authentication context 87.75%. Shared components 93.87%. Pages 94.70%. |
| `npm.cmd run build -w frontend` | Passed. Vite built 53 modules. |
| `npm.cmd run typecheck -w frontend` | Passed. |
| `npm.cmd exec -- eslint frontend` | Passed. |
| Prettier verification for frontend sources and configuration | Passed. |

The V8 artifact is available locally at `frontend/coverage/index.html`. Vitest renders the app directly, so its metric includes the uncovered set-up line in `main.tsx`. Chrome exercised that entry point.

## Browser and API checks

Headless Chrome was driven with bundled Playwright. The API was mounted locally with an ephemeral signing key and a connection verified to have only `readWrite` on `event_ticket_test`.

| Check | Result |
| --- | --- |
| Authentication and authorization | Passed registration from a protected route, return to the requested page, sign-in, sign-out, and a direct admin-route denial for a regular user. |
| Admin event management | Passed real create, edit, add-seats, and archive requests. |
| Responsive layout | Passed at 1440, 768, and 390 CSS pixels. The event grid used 3, 2, and 1 columns respectively with no horizontal overflow. Desktop, mobile, and sign-in captures were reviewed. |
| Search and booking | Passed combined name or venue search and category, sold-out controls, mobile quantity and total, booking confirmation, and inventory reduction from 8 to 6. |
| Keyboard interaction | Passed Escape dismissal of the booking dialog and focus restoration to its trigger. |
| Booking history | Passed stored totals, confirmation before cancellation, inventory restoration to 8, and continued access to history after the event was archived. |
| Test data | The temporary users, bookings, and events were removed. |

Two browser timeouts were traced to the verification harness. The first expected the events page after a redirect correctly returned to Admin. The second came from PowerShell encoding the rupee symbol in a text assertion. The corrected run passed the entire browser journey.

The interface displays prices in INR and dates in the browser's timezone. This is a presentation choice because the API returns numeric prices without a currency field. Event details use the fields already present in the list and search responses.

## Remaining work

The browser run covered Chrome at three viewport sizes. Formal assistive-technology and cross-browser checks remain outside this run. Final submission packaging and Git history remain open.

## Image provenance

Built-in ImageGen produced the venue photo used on the sign-in and discovery pages. The project copy is [concert-venue.png](../frontend/public/images/concert-venue.png).

> Photorealistic editorial concert photography for an original event-booking web app hero. A large live-music venue at night, audience viewed from behind in dark silhouettes, stage on the right, strong violet and fuchsia spotlights in atmospheric haze, with a few cool blue accents. The left third is especially dark for white text overlaid by the site, with room on the right for the lights and crowd. Dramatic, believable natural crowd details, professional wide horizontal 3:2 landscape framing. Deep aubergine and violet palette. No text, logos, marks, signage, or identifiable performers.
