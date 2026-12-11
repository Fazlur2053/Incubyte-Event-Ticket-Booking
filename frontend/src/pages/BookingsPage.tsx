import { useState } from "react";
import { Link } from "react-router";
import { ApiError, errorMessage } from "../api/client";
import type { Booking } from "../api/types";
import { useResource } from "../api/useResource";
import { useAuth } from "../auth/AuthContext";
import { Dialog } from "../components/Dialog";
import { Feedback } from "../components/Feedback";
import { dateTime, money } from "../components/format";
import { useClock } from "../components/useClock";

function canCancel(booking: Booking, now: number) {
  return (
    booking.status === "confirmed" &&
    booking.canCancel &&
    booking.event !== null &&
    Date.parse(booking.event.startsAt) > now
  );
}

export function BookingsPage() {
  const { request } = useAuth();
  const history = useResource<{ bookings: Booking[] }>("/bookings/me");
  const now = useClock();
  const [selected, select] = useState<Booking | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const currentFromHistory = history.data?.bookings.find(
    (booking) => booking.id === selected?.id,
  );
  const current = currentFromHistory ?? selected;
  const confirmEnabled = Boolean(
    currentFromHistory && canCancel(currentFromHistory, now) && !pending,
  );

  async function cancel() {
    if (!current || !confirmEnabled || !canCancel(current, Date.now())) return;
    setPending(true);
    setError("");
    try {
      const { booking } = await request<{ booking: Booking }>(
        `/bookings/${encodeURIComponent(current.id)}/cancel`,
        { method: "POST" },
      );
      history.update((data) => ({
        bookings: data.bookings.map((item) =>
          item.id === booking.id ? booking : item,
        ),
      }));
      select(null);
      setSuccess(true);
    } catch (error) {
      setError(errorMessage(error));
      if (
        error instanceof ApiError &&
        (error.status === 409 || error.status === 404)
      )
        history.reload();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="page-stack">
      <header className="page-heading">
        <h1>My bookings</h1>
        <p className="muted">
          View your tickets and manage upcoming reservations.
        </p>
      </header>
      {success && (
        <p className="notice notice-success" role="status">
          Booking cancelled.
        </p>
      )}
      <Feedback
        loading={history.loading}
        error={history.error}
        label="bookings"
        retry={history.reload}
      >
        {history.data?.bookings.length ? (
          <div className="booking-list">
            {history.data.bookings.map((booking) => {
              const name = booking.event?.name ?? "Event details unavailable";
              return (
                <article key={booking.id} className="surface booking-card">
                  <div className="booking-detail">
                    <div className="button-row">
                      <span
                        className={`tag ${booking.status === "confirmed" ? "tag-confirmed" : "tag-cancelled"}`}
                      >
                        {booking.status === "confirmed"
                          ? "Confirmed"
                          : "Cancelled"}
                      </span>
                      {booking.event?.archived && (
                        <span className="tag">Archived event</span>
                      )}
                    </div>
                    <h2>{name}</h2>
                    {booking.event && (
                      <div className="muted">
                        <p>{booking.event.venue}</p>
                        <p>
                          <time dateTime={booking.event.startsAt}>
                            {dateTime(booking.event.startsAt)}
                          </time>
                        </p>
                      </div>
                    )}
                    <p className="muted booking-time">
                      Booked{" "}
                      <time dateTime={booking.bookedAt}>
                        {dateTime(booking.bookedAt)}
                      </time>
                    </p>
                  </div>
                  <div className="booking-actions">
                    <p>
                      <strong>{money(booking.totalPrice)}</strong>
                    </p>
                    <p className="muted">
                      {booking.tickets}{" "}
                      {booking.tickets === 1 ? "ticket" : "tickets"}
                    </p>
                    {canCancel(booking, now) && (
                      <button
                        className="button button-quiet"
                        type="button"
                        aria-label={`Cancel booking for ${name}`}
                        onClick={() => {
                          setError("");
                          setSuccess(false);
                          select(booking);
                        }}
                      >
                        Cancel booking
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="surface empty">
            <p className="muted">You have no bookings yet.</p>
            <Link className="button button-primary" to="/events">
              Browse upcoming events
            </Link>
          </div>
        )}
      </Feedback>
      {current && (
        <Dialog
          title="Cancel booking?"
          onClose={() => select(null)}
          pending={pending}
        >
          <div className="section-stack">
            <p>
              Cancel your {current.tickets}{" "}
              {current.tickets === 1 ? "ticket" : "tickets"} for{" "}
              <strong>{current.event?.name ?? "this event"}</strong>?
            </p>
            {error && (
              <p className="notice notice-error" role="alert">
                {error}
              </p>
            )}
            <div className="button-row">
              <button
                className="button button-quiet"
                type="button"
                disabled={pending}
                onClick={() => select(null)}
              >
                Keep booking
              </button>
              <button
                className="button button-danger"
                type="button"
                disabled={!confirmEnabled}
                onClick={cancel}
              >
                {pending ? "Cancelling…" : "Confirm cancellation"}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
