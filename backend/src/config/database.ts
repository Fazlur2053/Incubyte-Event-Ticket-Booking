import mongoose from "mongoose";

export type DatabaseTarget = "development" | "test";

interface DatabaseConfig {
  uri: string;
  dbName: string;
}

export class DatabaseConfigError extends Error {}

export function readDatabaseConfig(
  target: DatabaseTarget,
  env: NodeJS.ProcessEnv = process.env,
): DatabaseConfig {
  const uriKey = target === "test" ? "TEST_MONGODB_URI" : "MONGODB_URI";
  const nameKey =
    target === "test" ? "TEST_MONGODB_DB_NAME" : "MONGODB_DB_NAME";
  const uri = required(env, uriKey);
  const dbName = required(env, nameKey);

  if (!/^mongodb(?:\+srv)?:\/\//.test(uri)) {
    throw new DatabaseConfigError(
      `${uriKey} must start with mongodb:// or mongodb+srv://.`,
    );
  }

  if (target === "test") {
    const developmentName = required(env, "MONGODB_DB_NAME");
    if (dbName.toLowerCase() === developmentName.toLowerCase()) {
      throw new DatabaseConfigError(
        "MONGODB_DB_NAME and TEST_MONGODB_DB_NAME must differ.",
      );
    }
  }

  return { uri, dbName };
}

function required(env: NodeJS.ProcessEnv, key: string): string {
  const value = env[key]?.trim();
  if (!value) {
    throw new DatabaseConfigError(`${key} must be set in backend/.env.`);
  }
  return value;
}

export async function connectDatabase({ uri, dbName }: DatabaseConfig) {
  const connection = mongoose.createConnection(uri, {
    dbName,
    serverSelectionTimeoutMS: 8_000,
  });
  try {
    return await connection.asPromise();
  } catch (error) {
    await connection.close().catch(() => undefined);
    throw error;
  }
}
