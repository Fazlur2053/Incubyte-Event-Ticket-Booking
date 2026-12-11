import type { QueryFilter } from "mongoose";
import { invalidInput, objectFields } from "../middleware/http";
import { dateTime, integerField, textField } from "../middleware/validation";
import {
  maxEventCodeLength,
  maxPriceMinor,
  maxSeats,
  type EventRecord,
} from "./event.model";

function eventCode(value: unknown) {
  const code = textField(value, "Event code", maxEventCodeLength).toUpperCase();
  if (code.length > maxEventCodeLength) {
    throw invalidInput(
      `Event code must be at most ${maxEventCodeLength} characters after uppercasing.`,
    );
  }
  if (!/^[A-Z0-9][A-Z0-9_-]*$/.test(code)) {
    throw invalidInput(
      "Event code must start with a letter or digit and use only letters, digits, hyphens, or underscores.",
    );
  }
  return code;
}

function minorUnits(value: string, label: string) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) {
    throw invalidInput(
      `${label} must be a non-negative amount with up to two decimal places.`,
    );
  }
  const [whole, fraction = ""] = value.split(".");
  return integerField(
    Number(whole) * 100 + Number(fraction.padEnd(2, "0")),
    label,
    0,
    maxPriceMinor,
  );
}

const eventFields = {
  code: eventCode,
  name: (value: unknown) => textField(value, "Name"),
  venue: (value: unknown) => textField(value, "Venue"),
  category: (value: unknown) => textField(value, "Category"),
  startsAt: (value: unknown) => dateTime(value, "Starts at"),
  ticketPrice: (value: unknown) => {
    if (typeof value !== "number")
      throw invalidInput("Ticket price must be a number.");
    return minorUnits(String(value), "Ticket price");
  },
  availableSeats: (value: unknown) =>
    integerField(value, "Available seats", 0, maxSeats),
};

export function newEvent(value: unknown) {
  const fields = objectFields(value);
  return {
    code: eventFields.code(fields.code),
    name: eventFields.name(fields.name),
    venue: eventFields.venue(fields.venue),
    category: eventFields.category(fields.category),
    startsAt: eventFields.startsAt(fields.startsAt),
    ticketPriceMinor: eventFields.ticketPrice(fields.ticketPrice),
    availableSeats: eventFields.availableSeats(fields.availableSeats),
  };
}

export function eventChanges(value: unknown) {
  const fields = objectFields(value);
  const changes = Object.fromEntries(
    Object.entries(eventFields)
      .filter(([key]) => Object.hasOwn(fields, key))
      .map(([key, validate]) => [
        key === "ticketPrice" ? "ticketPriceMinor" : key,
        validate(fields[key]),
      ]),
  ) as Partial<ReturnType<typeof newEvent>>;
  if (!Object.keys(changes).length)
    throw invalidInput("Provide at least one event field to update.");
  return changes;
}

export function addedSeats(value: unknown) {
  return integerField(objectFields(value).seats, "Seats", 1, maxSeats);
}

function literalPattern(text: string, exact = false) {
  const escaped = text.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g, "\\$&");
  return new RegExp(exact ? `^${escaped}$` : escaped, "i");
}

export function eventSearch(
  query: Record<string, unknown>,
  now = new Date(),
): QueryFilter<EventRecord> {
  const filter: QueryFilter<EventRecord> = {
    archivedAt: null,
    startsAt: { $gt: now },
  };
  for (const field of ["q", "name", "venue", "category"] as const) {
    if (query[field] === undefined) continue;
    const pattern = literalPattern(
      textField(query[field], field),
      field === "category",
    );
    if (field === "q") filter.$or = [{ name: pattern }, { venue: pattern }];
    else filter[field] = pattern;
  }

  const from =
    query.from === undefined ? undefined : dateTime(query.from, "From");
  const to = query.to === undefined ? undefined : dateTime(query.to, "To");
  if (from && to && from > to)
    throw invalidInput("From must be on or before to.");
  filter.startsAt = {
    $gt: now,
    ...(from && { $gte: from }),
    ...(to && { $lte: to }),
  };

  const readPrice = (key: "minPrice" | "maxPrice") => {
    const value = query[key];
    return value === undefined
      ? undefined
      : minorUnits(textField(value, key, 24), key);
  };
  const min = readPrice("minPrice");
  const max = readPrice("maxPrice");
  if (min !== undefined && max !== undefined && min > max)
    throw invalidInput("Minimum price cannot exceed maximum price.");
  if (min !== undefined || max !== undefined) {
    filter.ticketPriceMinor = {
      ...(min !== undefined && { $gte: min }),
      ...(max !== undefined && { $lte: max }),
    };
  }
  return filter;
}
