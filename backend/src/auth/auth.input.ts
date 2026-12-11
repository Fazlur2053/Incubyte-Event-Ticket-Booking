import { invalidInput, objectFields } from "../middleware/http";

export function normalizeEmail(value: unknown): string {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw invalidInput("Provide a valid email address.");
  }
  return email;
}

function credentials(
  fields: Record<string, unknown>,
  minimumPasswordBytes: number,
) {
  const email = normalizeEmail(fields.email);
  const password = fields.password;
  const size = typeof password === "string" ? Buffer.byteLength(password) : 0;
  if (
    typeof password !== "string" ||
    size < minimumPasswordBytes ||
    size > 72
  ) {
    throw invalidInput(
      `Password must be between ${minimumPasswordBytes} and 72 bytes.`,
    );
  }
  return { email, password };
}

export function registration(value: unknown) {
  const fields = objectFields(value);
  const name = typeof fields.name === "string" ? fields.name.trim() : "";
  if (!name || name.length > 100) {
    throw invalidInput("Provide a name of 1 to 100 characters.");
  }
  return { name, ...credentials(fields, 8) };
}

export function login(value: unknown) {
  return credentials(objectFields(value), 1);
}
