import { isObjectIdOrHexString } from "mongoose";
import { invalidInput } from "./http";

export function objectId(value: unknown, label: string) {
  if (typeof value !== "string" || !isObjectIdOrHexString(value)) {
    throw invalidInput(`Provide a valid ${label} ID.`);
  }
  return value;
}

export function textField(value: unknown, label: string, max = 120) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text || text.length > max) {
    throw invalidInput(`${label} must contain 1 to ${max} characters.`);
  }
  return text;
}

export function integerField(
  value: unknown,
  label: string,
  min: number,
  max: number,
) {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < min ||
    value > max
  ) {
    throw invalidInput(
      `${label} must be a whole number from ${min} to ${max}.`,
    );
  }
  return value;
}

export function dateTime(value: unknown, label: string) {
  const match =
    typeof value === "string" &&
    /^(\d{4})-(\d{2})-(\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(
      value,
    );
  if (match) {
    const [, year, month, day] = match;
    const monthEnd = new Date(0);
    monthEnd.setUTCFullYear(Number(year), Number(month), 0);
    const parsed = new Date(match[0]);
    if (
      Number(month) >= 1 &&
      Number(month) <= 12 &&
      Number(day) >= 1 &&
      Number(day) <= monthEnd.getUTCDate() &&
      Number.isFinite(parsed.getTime())
    ) {
      return parsed;
    }
  }
  throw invalidInput(
    `${label} must be a valid ISO date and time with a UTC offset.`,
  );
}
