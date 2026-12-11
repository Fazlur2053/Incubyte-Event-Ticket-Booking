import { useId, useState, type FormEvent } from "react";
import type { TicketEvent } from "../api/types";
import { errorMessage } from "../api/client";

export type EventFields = Omit<TicketEvent, "id">;

function localInput(iso: string) {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 23);
}

function readEvent(form: FormData): EventFields {
  const get = (field: string) => String(form.get(field) ?? "").trim();
  const code = get("code").toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(code))
    throw new Error(
      "Enter a valid event code using letters, digits, hyphens, or underscores.",
    );
  const name = get("name");
  const venue = get("venue");
  const category = get("category");
  if ([name, venue, category].some((value) => !value || value.length > 120)) {
    throw new Error(
      "Enter the event name, venue, and category (up to 120 characters each).",
    );
  }
  const startsAt = new Date(get("startsAt"));
  if (!Number.isFinite(startsAt.getTime()))
    throw new Error("Enter a valid start date and time.");
  const price = get("ticketPrice");
  const ticketPrice = Number(price);
  if (!/^\d+(?:\.\d{1,2})?$/.test(price) || ticketPrice > 10_000_000) {
    throw new Error(
      "Enter a ticket price from 0 to 10,000,000 with up to two decimal places.",
    );
  }
  const seats = get("availableSeats");
  const availableSeats = Number(seats);
  if (
    !/^\d+$/.test(seats) ||
    !Number.isSafeInteger(availableSeats) ||
    availableSeats > 1_000_000
  ) {
    throw new Error(
      "Enter a whole number of available seats from 0 to 1,000,000.",
    );
  }
  return {
    code,
    name,
    venue,
    category,
    startsAt: startsAt.toISOString(),
    ticketPrice,
    availableSeats,
  };
}

export function EventForm({
  event,
  pending,
  error,
  onSave,
}: {
  event?: TicketEvent;
  pending: boolean;
  error: string;
  onSave: (values: Partial<EventFields>) => void;
}) {
  const [validation, setValidation] = useState("");
  const timeZoneId = useId();

  function submit(form: FormEvent<HTMLFormElement>) {
    form.preventDefault();
    if (pending) return;
    try {
      const draft = readEvent(new FormData(form.currentTarget));
      const changes = event
        ? (Object.fromEntries(
            (Object.keys(draft) as (keyof EventFields)[])
              .filter((key) => draft[key] !== event[key])
              .map((key) => [key, draft[key]]),
          ) as Partial<EventFields>)
        : draft;
      if (!Object.keys(changes).length) throw new Error("No changes to save.");
      setValidation("");
      onSave(changes);
    } catch (error) {
      setValidation(errorMessage(error));
    }
  }

  return (
    <form className="form-stack" noValidate onSubmit={submit}>
      <div className="edit-grid">
        <label>
          Event code
          <input
            name="code"
            defaultValue={event?.code}
            required
            maxLength={40}
          />
        </label>
        <label>
          Event name
          <input
            name="name"
            defaultValue={event?.name}
            required
            maxLength={120}
          />
        </label>
        <label>
          Venue
          <input
            name="venue"
            defaultValue={event?.venue}
            required
            maxLength={120}
          />
        </label>
        <label>
          Category
          <input
            name="category"
            defaultValue={event?.category}
            required
            maxLength={120}
          />
        </label>
        <label>
          Starts at
          <input
            name="startsAt"
            type="datetime-local"
            step="0.001"
            aria-describedby={timeZoneId}
            defaultValue={event ? localInput(event.startsAt) : undefined}
            required
          />
        </label>
        <label>
          Ticket price
          <input
            name="ticketPrice"
            type="number"
            min="0"
            step="0.01"
            defaultValue={event?.ticketPrice}
            required
          />
        </label>
        <label>
          Available seats
          <input
            name="availableSeats"
            type="number"
            min="0"
            step="1"
            defaultValue={event?.availableSeats}
            required
          />
        </label>
      </div>
      <p className="muted form-note" id={timeZoneId}>
        Times use your browser timezone (
        {Intl.DateTimeFormat().resolvedOptions().timeZone}). Prices are in INR.
      </p>
      {(validation || error) && (
        <p className="notice notice-error" role="alert">
          {validation || error}
        </p>
      )}
      <button
        className="button button-primary"
        type="submit"
        disabled={pending}
      >
        {pending ? "Saving…" : event ? "Save changes" : "Create event"}
      </button>
    </form>
  );
}
