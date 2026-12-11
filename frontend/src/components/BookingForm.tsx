import { useState, type FormEvent } from "react";
import { ApiError, errorMessage } from "../api/client";
import type { Booking, TicketEvent } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { Dialog } from "./Dialog";
import { availableSeats, dateTime, money } from "./format";

export function bookingDisabledReason(event: TicketEvent, now: number) {
  if (Date.parse(event.startsAt) <= now) return "Event started";
  if (event.availableSeats <= 0) return "Sold out";
  return "";
}

export function BookingForm({
  event,
  now,
  refreshing,
  removed,
  onClose,
  onBooked,
  onConflict,
}: {
  event: TicketEvent;
  now: number;
  refreshing: boolean;
  removed: boolean;
  onClose: () => void;
  onBooked: (booking: Booking) => void;
  onConflict: () => void;
}) {
  const { request } = useAuth();
  const [quantity, setQuantity] = useState("1");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const tickets = Number(quantity);
  const valid =
    Number.isSafeInteger(tickets) &&
    tickets >= 1 &&
    tickets <= event.availableSeats;
  const unavailable = removed
    ? "Event no longer available"
    : bookingDisabledReason(event, now);
  const disabled = pending || refreshing || Boolean(unavailable);

  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (disabled || bookingDisabledReason(event, Date.now())) return;
    if (!valid) {
      setError(`Choose a whole number from 1 to ${event.availableSeats}.`);
      return;
    }
    setPending(true);
    setError("");
    try {
      const { booking } = await request<{ booking: Booking }>(
        `/events/${encodeURIComponent(event.id)}/book`,
        {
          method: "POST",
          body: { tickets },
        },
      );
      onBooked(booking);
    } catch (error) {
      setError(errorMessage(error));
      if (
        error instanceof ApiError &&
        (error.status === 409 || error.status === 404)
      )
        onConflict();
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog title={event.name} onClose={onClose} pending={pending}>
      <div className="section-stack">
        <div className="muted">
          <p>{event.venue}</p>
          <p>
            <time dateTime={event.startsAt}>{dateTime(event.startsAt)}</time> ·{" "}
            {event.category}
          </p>
        </div>
        <p>
          {unavailable || availableSeats(event.availableSeats)} ·{" "}
          {money(event.ticketPrice)} per ticket
        </p>
        <form className="form-stack" noValidate onSubmit={submit}>
          <label>
            Ticket quantity
            <input
              type="number"
              min="1"
              max={Math.max(1, event.availableSeats)}
              step="1"
              value={quantity}
              onChange={(change) => setQuantity(change.target.value)}
              disabled={disabled}
              required
            />
          </label>
          <div className="price-summary">
            <span>Total</span>
            <strong>
              {valid
                ? money((Math.round(event.ticketPrice * 100) * tickets) / 100)
                : "—"}
            </strong>
          </div>
          {error && (
            <p className="notice notice-error" role="alert">
              {error}
            </p>
          )}
          <button
            className="button button-primary"
            type="submit"
            disabled={disabled}
          >
            {pending ? "Booking tickets…" : "Confirm booking"}
          </button>
        </form>
      </div>
    </Dialog>
  );
}
