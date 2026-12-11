import { once } from "node:events";
import { createApp } from "./app";
import { readAppConfig } from "./config/app-config";
import { connectDatabase, readDatabaseConfig } from "./config/database";

export async function startBackend(env: NodeJS.ProcessEnv = process.env) {
  const { port, jwtSecret } = readAppConfig(env);
  const connection = await connectDatabase(
    readDatabaseConfig("development", env),
  );
  try {
    const server = createApp({ connection, jwtSecret }).listen(
      port,
      "127.0.0.1",
    );
    await once(server, "listening");
    return { server, connection, port };
  } catch (error) {
    await connection.close().catch(() => undefined);
    throw error;
  }
}
