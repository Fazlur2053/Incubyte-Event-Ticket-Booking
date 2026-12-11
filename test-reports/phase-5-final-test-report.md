# Phase 5 final test report

The final verification ran on 11 December 2026 using Node.js 22.23.4 and npm 10.9.9. Automated integration tests and live browser checks used `event_ticket_test`. The browsers connected through temporary local servers whose Atlas account was verified to have only `readWrite` on that database.

## Automated results

| Command | Observed result |
| --- | --- |
| `npm.cmd test -w backend -- events.test.ts -t normalization` before the fix | RED. The new test expected HTTP 400 and received HTTP 500. |
| Same focused Jest command after the fix | GREEN. The new test passed for create and update and verified that an invalid update left the stored code intact. |
| `npm.cmd test` | 89 passed across both workspaces. Backend 67 tests in 8 suites and frontend 22 tests in 6 files. |
| `npm.cmd test -w backend -- --coverage --roots=tests --roots=src --collectCoverageFrom=src/**/*.ts --coverageReporters=text --coverageReporters=html` | 8 Jest suites, 67 passed, 0 failed. |
| `npm.cmd test -w frontend -- --coverage` | 6 Vitest files, 22 passed, 0 failed. |
| `npm.cmd run build` | Backend TypeScript and frontend Vite builds passed. |
| `npm.cmd run typecheck` | Both workspaces passed. |
| `npm.cmd run lint` | Repository ESLint passed. |
| `npm.cmd run format:check` | All files selected by the project Prettier configuration passed. |

| Source coverage | Statements | Branches | Functions | Lines |
| --- | ---: | ---: | ---: | ---: |
| Backend | 93.53% | 87.96% | 95.34% | 94.25% |
| Frontend | 88.41% | 82.98% | 91.34% | 92.95% |

The coverage commands generate local HTML in `backend/coverage/` and `frontend/coverage/`. Both directories are ignored by Git.

## Regression fix

Event codes are uppercased before persistence. Some valid-length inputs expand during uppercasing, so Mongoose received a value longer than the 40-character schema limit. The RED test reproduced that failure through the administrator API on Atlas. The fix validates the length after uppercasing and shares the limit between the request validator and model. Valid existing normalization and uniqueness behavior were preserved. The green test exercises both create and update. The full suites passed afterward.

## Integration evidence

| Area | Evidence from the final run |
| --- | --- |
| Accounts and permissions | Real registration and login, bcrypt verification, expiring bearer tokens, regular-user and admin authorization, anonymous 401, and forbidden 403. |
| Events | Admin create, update, archive, and add seats. Protected upcoming list, name and venue search, combined category, date, and price filters, invalid fields and IDs, and duplicate codes on create and update. |
| Booking | Successful booking and price snapshot, invalid or excessive quantities, sold-out UI, and rejection after the event starts. Six simultaneous requests for two tickets with three available produced one booking and five conflicts. |
| Booking history and cancellation | Owner-only cancellation before start, duplicate cancellation rejection, one seat restoration under concurrent cancellation, and intact history after archiving. |
| Rollback | Forced booking and cancellation write failures preserved the original inventory and booking state. |
| Isolation and cleanup | Both browser runs confirmed the test account scope and verified removal of their own temporary users, events, and bookings. Jest fixtures remove only records owned by their suite. |

## Browser verification and screenshots

The browser check used a temporary Node harness, bundled Playwright, a built Vite preview, and the compiled Express application. Each full journey ran against the actual API. Both browsers verified registration and return to a protected route, sign-in and sign-out, denied regular-user access to Admin, admin creation and editing, adding seats, search, a sold-out state, mobile booking and focus restoration, cancellation, and history after archive.

| Browser | Layouts exercised | Outcome |
| --- | --- | --- |
| Chrome 158.0.8127.108 | 1440, 768, and 390 CSS px | Passed. The event grid used 3, 2, and 1 columns with no horizontal overflow. |
| Edge 158.0.4370.61 | 1440, 768, and 390 CSS px | Passed. The same layout and workflows were exercised independently in Edge. |

Ten final screenshots were taken in Chrome. All PNGs decoded successfully, and the README links were checked against the files. The screenshots show the local application running with temporary Atlas test data. Firefox and Safari were outside the browser run. Keyboard dismissal and focus return were exercised in Chrome and Edge. Formal assistive-technology testing remains outside this audit.
