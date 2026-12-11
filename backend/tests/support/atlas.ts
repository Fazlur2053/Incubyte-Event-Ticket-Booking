import { randomUUID } from "node:crypto";
import { connectDatabase, readDatabaseConfig } from "../../src/config/database";

export const signingKey =
  "integration-test-signing-key-never-used-by-the-server";

export async function connectTestDatabase() {
  try {
    const config = readDatabaseConfig("test");
    if (config.dbName !== "event_ticket_test") throw new Error();
    return await connectDatabase(config);
  } catch {
    throw new Error("Could not connect to the dedicated Atlas test database.");
  }
}

export function testEmail() {
  return `${randomUUID()}@assessment-test.example`;
}
