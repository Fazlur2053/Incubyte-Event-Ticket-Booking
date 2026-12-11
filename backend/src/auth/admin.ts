import { normalizeEmail } from "./auth.input";
import type { UserModel } from "./user.model";

export async function promoteUser(users: UserModel, email: string) {
  const result = await users.updateOne(
    { email: normalizeEmail(email) },
    { $set: { role: "admin" } },
    { runValidators: true },
  );
  return result.matchedCount === 1;
}
