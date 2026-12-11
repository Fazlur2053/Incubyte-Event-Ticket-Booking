import type { ReactNode } from "react";
import type { TicketEvent } from "../api/types";
import { availableSeats, dateTime, money } from "./format";

export function EventCard({
  event,
  children,
}: {
  event: TicketEvent;
  children?: ReactNode;
}) {
  const date = new Date(event.startsAt);
  return (
    <article className="surface event-card">
      <div className="event-cap">
        <div className="calendar-date" aria-hidden="true">
          <strong>{date.getDate()}</strong>
          <span>{date.toLocaleString("en-IN", { month: "short" })}</span>
        </div>
        <span className="tag">{event.category}</span>
      </div>
      <div className="event-body">
        <h3>{event.name}</h3>
        <p className="muted">{event.venue}</p>
        <p className="muted">
          <time dateTime={event.startsAt}>{dateTime(event.startsAt)}</time>
        </p>
        <p className="event-code">{event.code}</p>
        <div className="card-footer">
          <div>
            <strong>{money(event.ticketPrice)}</strong>
            <p className="seat-label">{availableSeats(event.availableSeats)}</p>
          </div>
          {children}
        </div>
      </div>
    </article>
  );
}
