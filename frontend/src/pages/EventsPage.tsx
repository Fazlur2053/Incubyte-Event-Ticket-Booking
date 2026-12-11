import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import type { Booking, EventList, TicketEvent } from "../api/types";
import { useResource } from "../api/useResource";
import { BookingForm, bookingDisabledReason } from "../components/BookingForm";
import { EventCard } from "../components/EventCard";
import { Feedback } from "../components/Feedback";
import { money } from "../components/format";
import { useClock } from "../components/useClock";

function searchQuery(form: FormData) {
  const get = (key: string) => String(form.get(key) ?? "").trim();
  const from = get("from");
  const to = get("to");
  const min = get("minPrice");
  const max = get("maxPrice");
  if (from && to && from > to)
    throw new Error("From date must be on or before to date.");
  if (
    [min, max].some(
      (price) =>
        price &&
        (!/^\d+(?:\.\d{1,2})?$/.test(price) || Number(price) > 10_000_000),
    )
  ) {
    throw new Error(
      "Enter prices from 0 to 10,000,000 with up to two decimal places.",
    );
  }
  if (min && max && Number(min) > Number(max))
    throw new Error("Minimum price cannot exceed maximum price.");
  const values = {
    q: get("q"),
    category: get("category"),
    minPrice: min,
    maxPrice: max,
    from: from ? new Date(`${from}T00:00:00`).toISOString() : "",
    to: to ? new Date(`${to}T23:59:59.999`).toISOString() : "",
  };
  return new URLSearchParams(
    Object.entries(values).filter(([, value]) => value),
  ).toString();
}

export function EventsPage() {
  const [query, setQuery] = useState("");
  const [formError, setFormError] = useState("");
  const [selected, select] = useState<TicketEvent | null>(null);
  const [confirmation, setConfirmation] = useState<Booking | null>(null);
  const events = useResource<EventList>(
    query ? `/events/search?${query}` : "/events",
  );
  const now = useClock();
  const currentEvent = events.data?.events.find(
    (event) => event.id === selected?.id,
  );
  const selectedEvent = currentEvent ?? selected;

  function booked(booking: Booking) {
    const updated = booking.event;
    if (updated) {
      events.update((data) => ({
        events: data.events.map((event) =>
          event.id === updated.id ? updated : event,
        ),
      }));
    } else {
      events.reload();
    }
    setConfirmation(booking);
    select(null);
  }

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const next = searchQuery(new FormData(event.currentTarget));
      setFormError("");
      if (next === query) events.reload();
      else setQuery(next);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Check the filter values.",
      );
    }
  }

  return (
    <div className="page-stack">
      <section className="event-hero">
        <div>
          <h1>Explore live events</h1>
          <p>Find your next show and reserve your seats.</p>
        </div>
      </section>
      <form
        noValidate
        className="surface filter-form"
        aria-label="Event filters"
        onSubmit={apply}
        onReset={() => {
          setQuery("");
          setFormError("");
        }}
      >
        <label>
          Search by name or venue
          <input
            type="search"
            name="q"
            placeholder="Try a venue or event name"
            maxLength={120}
          />
        </label>
        <div className="filter-grid">
          <label>
            Category
            <input name="category" placeholder="Any category" maxLength={120} />
          </label>
          <label>
            From date
            <input type="date" name="from" />
          </label>
          <label>
            To date
            <input type="date" name="to" />
          </label>
          <label>
            Min price
            <input
              type="number"
              name="minPrice"
              min="0"
              step="0.01"
              placeholder="Any"
            />
          </label>
          <label>
            Max price
            <input
              type="number"
              name="maxPrice"
              min="0"
              step="0.01"
              placeholder="Any"
            />
          </label>
        </div>
        {formError && (
          <p className="notice notice-error" role="alert">
            {formError}
          </p>
        )}
        <div className="button-row">
          <button className="button button-primary" type="submit">
            Apply filters
          </button>
          <button className="button button-quiet" type="reset">
            Clear filters
          </button>
        </div>
      </form>
      <section aria-labelledby="upcoming-heading" className="section-stack">
        <h2 id="upcoming-heading">
          {query ? "Search results" : "Upcoming events"}
        </h2>
        {confirmation && (
          <div className="notice notice-success" role="status">
            <strong>Booking confirmed.</strong> {confirmation.tickets}{" "}
            {confirmation.tickets === 1 ? "ticket" : "tickets"} ·{" "}
            {money(confirmation.totalPrice)}{" "}
            <Link className="text-link" to="/bookings">
              View my bookings
            </Link>
          </div>
        )}
        <Feedback
          loading={events.loading}
          error={events.error}
          label="events"
          retry={events.reload}
        >
          {events.data?.events.length ? (
            <div className="event-grid">
              {events.data.events.map((event) => {
                const disabled = bookingDisabledReason(event, now);
                return (
                  <EventCard key={event.id} event={event}>
                    <button
                      className="button button-primary"
                      type="button"
                      disabled={Boolean(disabled)}
                      aria-label={
                        disabled
                          ? `${event.name}: ${disabled}`
                          : `Book tickets for ${event.name}`
                      }
                      onClick={() => select(event)}
                    >
                      {disabled || "Book tickets"}
                    </button>
                  </EventCard>
                );
              })}
            </div>
          ) : (
            <p className="surface empty muted">
              {query
                ? "No events match your filters."
                : "No upcoming events are available."}
            </p>
          )}
        </Feedback>
      </section>
      {selectedEvent && (
        <BookingForm
          key={selectedEvent.id}
          event={selectedEvent}
          now={now}
          refreshing={events.loading}
          removed={Boolean(events.data && !currentEvent)}
          onClose={() => select(null)}
          onBooked={booked}
          onConflict={events.reload}
        />
      )}
    </div>
  );
}
