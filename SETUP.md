# Project setup

Install Node.js 22.13+ in the 22.x line or a supported newer version, npm, and Git. From the repository root, run `npm ci` to install the workspace dependencies. On PowerShell, use `npm.cmd` if execution policy blocks `npm.ps1`.

## MongoDB Atlas

1. Select an Atlas replica-set deployment. Add the machine's current public IP to the project's IP access list.
2. Create two password-authenticated Atlas database users. Give the development user the `readWrite` privilege for `event_ticket_dev` only and the test user the same privilege for `event_ticket_test` only. These are MongoDB database users.
3. Select **Connect → Drivers** in Atlas and copy the Node.js connection string. Make one URI per database user. Percent-encode special characters in the username or password within each URI.
4. In PowerShell, run `Copy-Item -LiteralPath backend/.env.example -Destination backend/.env` once. In the local `backend/.env`, set `MONGODB_URI` to the development user's URI and `TEST_MONGODB_URI` to the test user's URI. Keep the database names distinct and aligned with the assigned privileges. The project uses the explicit database names in this file. Keep the file local and ignored by Git.
5. Run `npm.cmd run verify:db` from the repository root. The verifier checks both connections, replica-set topology, and transactional writes and rollback. It prints the target label and a safe diagnostic if it fails. It never prints the connection string. A successful probe leaves an empty verification collection if MongoDB created it during the transaction.

Official references include [Atlas database users](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/), [Atlas IP access lists](https://www.mongodb.com/docs/atlas/security/ip-access-list/), and [Atlas driver connections](https://www.mongodb.com/docs/atlas/driver-connection/).

Set `JWT_SECRET` in the ignored `backend/.env` before starting the API. Supply a randomly generated secret of at least 32 bytes and keep it local. Backend integration tests use an independent test signing key and connect only to `event_ticket_test`.

Register an account before granting admin access. Build the backend with `npm run build -w backend`, then run `npm run promote-admin -w backend -- account@example.com` with the existing account email. The command changes that account in the configured development database. The API contract is documented in [backend/API.md](backend/API.md).

## Workspace commands

| Command                | Purpose                                                                         |
| ---------------------- | ------------------------------------------------------------------------------- |
| `npm run dev:backend`  | Start the backend on port 3001 by default.                                      |
| `npm run dev:frontend` | Start Vite. Its development proxy forwards `/api` to the backend on port 3001.  |
| `npm run typecheck`    | Type-check both workspaces.                                                     |
| `npm run lint`         | Run ESLint.                                                                     |
| `npm run format:check` | Check formatting with Prettier.                                                 |
| `npm run build`        | Build both workspaces.                                                          |
| `npm test`             | Run Jest and Vitest. Backend integration tests require the Atlas test database. |
| `npm run verify:db`    | Verify the live Atlas databases independently of the setup suites.              |
