import { Types } from "mongoose";
import {
  connectDatabase,
  DatabaseConfigError,
  readDatabaseConfig,
  type DatabaseTarget,
} from "../src/config/database";

async function verifyDatabase(target: DatabaseTarget) {
  const config = readDatabaseConfig(target);
  const connection = await connectDatabase(config);
  try {
    const database = connection.getClient().db(config.dbName);
    const topology = await database.command({ hello: 1 });
    if (typeof topology.setName !== "string" || !topology.isWritablePrimary) {
      throw new DatabaseConfigError("Expected a writable replica-set primary.");
    }

    const probes = database.collection<{ _id: Types.ObjectId }>(
      "_atlas_setup_probe",
    );
    const probe = { _id: new Types.ObjectId() };
    const session = await connection.startSession();
    try {
      session.startTransaction();
      await probes.insertOne(probe, { session });
      await session.abortTransaction();
      if (await probes.findOne(probe)) {
        throw new DatabaseConfigError(
          "The transaction write did not roll back.",
        );
      }

      session.startTransaction();
      await probes.insertOne(probe, { session });
      const deletion = await probes.deleteOne(probe, { session });
      if (deletion.deletedCount !== 1) {
        throw new DatabaseConfigError(
          "The transaction could not read its write.",
        );
      }
      await session.commitTransaction();
    } finally {
      await session.endSession();
    }
  } finally {
    await connection.close();
  }
}

async function verifyAll() {
  for (const target of ["development", "test"] as const) {
    try {
      await verifyDatabase(target);
      console.log(
        `${target}: replica set, transaction commit, and rollback verified.`,
      );
    } catch (error: unknown) {
      const detail =
        error instanceof DatabaseConfigError
          ? error.message
          : "Check the Atlas IP access list, database credentials, and readWrite permission.";
      console.error(`${target}: verification failed. ${detail}`);
      process.exitCode = 1;
    }
  }
}

void verifyAll();
