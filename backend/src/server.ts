import { startBackend } from "./bootstrap";
import { AppConfigError } from "./config/app-config";
import { DatabaseConfigError } from "./config/database";

async function start() {
  const { port } = await startBackend();
  console.log(`Backend listening on http://127.0.0.1:${port}`);
}

void start().catch((error: unknown) => {
  console.error(
    error instanceof DatabaseConfigError || error instanceof AppConfigError
      ? error.message
      : "Could not start the backend. Check the port and run npm run verify:db.",
  );
  process.exitCode = 1;
});
