import { promoteUser } from "../src/auth/admin";
import { getUserModel } from "../src/auth/user.model";
import { connectDatabase, readDatabaseConfig } from "../src/config/database";

async function main() {
  const email = process.argv[2];
  if (!email || process.argv.length !== 3) {
    console.error("Provide the email address of an existing account.");
    process.exitCode = 1;
    return;
  }
  const connection = await connectDatabase(readDatabaseConfig("development"));
  try {
    if (!(await promoteUser(getUserModel(connection), email))) {
      console.error("No account matches the supplied email address.");
      process.exitCode = 1;
      return;
    }
    console.log("Administrator access granted.");
  } finally {
    await connection.close();
  }
}

void main().catch(() => {
  console.error(
    "Could not grant administrator access. Check the email and database configuration.",
  );
  process.exitCode = 1;
});
