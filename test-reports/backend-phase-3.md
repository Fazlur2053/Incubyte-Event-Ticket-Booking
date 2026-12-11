# Phase 3 backend test report

Run on 11 December 2026 using the dedicated MongoDB Atlas database `event_ticket_test`. The integration fixtures create unique test records and remove their own records after each suite. Tests use a dedicated signing key.

## Red, green, and refactor

| Increment | Test files written first | Observed RED | Observed GREEN and refactor |
| --- | --- | --- | --- |
| Environment validation | `app-config.test.ts` | Jest could not resolve the configuration module. | 16 tests passed with the existing database configuration suite. Moved port validation into the shared environment reader and checked signing key length without including its value in errors. |
| Database and HTTP startup | `bootstrap.test.ts` | Jest could not resolve the bootstrap module. | 20 tests passed across bootstrap and both configuration suites. Startup waits for the database and listener, and closes the connection if the listener fails. |
| HTTP errors and validation | `http.test.ts` | Jest could not resolve the middleware module. | 9 tests passed across HTTP and bootstrap. Centralized validation, safe errors, and the response shape. |
| Registration and login | `auth.test.ts` | All 9 cases failed because the routes returned 404. | 9 tests passed on Atlas. Implemented bcrypt hashing, canonical email uniqueness, safe profiles, and expiring JWTs. |
| Bearer authentication and role authorization | `authorization.test.ts` | Jest could not resolve the admin promotion module. | 12 tests passed across authentication and authorization. Separated token handling and input parsing from route registration and reran the suite. |
| Event administration and discovery | `events.test.ts` | All 17 cases failed because the event routes returned 404. | 17 tests passed on Atlas. Shared event filtering and normalized codes, timestamps, and prices. The focused run reported 84.54% line coverage across the files it measured. |
| Booking, history, cancellation, and concurrent writes | `bookings.test.ts` | All 11 cases failed because booking and history routes were absent. | All 11 cases passed on Atlas. Transaction methods keep HTTP concerns separate from inventory and booking updates. The focused run reported 77.35% line coverage across the files it measured. |
| Trailing slash search regression | Additional case in `events.test.ts` | Search with a trailing slash returned an event outside the filter. | The search route now applies filters directly. The complete suite passed with 66 tests. |

No Git commits were created during these runs. This report records execution order and observed results.

## Final verification

| Command or check | Result |
| --- | --- |
| `npm.cmd test -w backend -- --coverage --roots=tests --roots=src --collectCoverageFrom=src/**/*.ts --coverageReporters=text` | 8 suites and 66 tests passed with zero failures. |
| Coverage across `backend/src` | 93.48% statements, 87.85% branches, 95.34% functions, 94.21% lines. |
| Module line coverage | Authentication 98.43%, events 94.78%, bookings 98.64%, configuration 94.11%, middleware 92.68%. |
| `npm.cmd run build -w backend` | Passed TypeScript compilation. |
| `npm.cmd exec -- eslint backend` | Passed. |
| Compiled HTTP listener | Passed. The live bootstrap connected to Atlas with the test account and the protected endpoint returned 401 without a token. |
| Fresh backend instance and Atlas connection | Passed. The same account could log in after the initial connection closed. The temporary account was removed. |
| Concurrent booking | Six simultaneous requests for two tickets produced one booking and five conflicts with three seats initially available. One seat remained. |
| Concurrent cancellation | Two simultaneous cancellation attempts produced one success and one conflict. The inventory was restored once. |
| Transaction rollback | A simulated booking insert failure preserved inventory. A simulated cancellation inventory failure preserved the confirmed booking and its inventory. |

The coverage run includes the thin `server.ts` launcher, which had 0% direct execution. The launcher delegates to the tested bootstrap, and live API requests ran through Express and Supertest against Atlas. Local launcher startup requires a configured `JWT_SECRET`. The admin promotion operation was tested against Atlas through the same service used by the CLI.
