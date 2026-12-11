import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { errorMessage } from "../api/client";
import type { EventList, TicketEvent } from "../api/types";
import { useResource } from "../api/useResource";
import { useAuth } from "../auth/AuthContext";
import { Dialog } from "../components/Dialog";
import { EventCard } from "../components/EventCard";
import { EventForm, type EventFields } from "../components/EventForm";
import { Feedback } from "../components/Feedback";

type AdminAction =
  | { kind: "create" }
  | { kind: "edit" | "seats" | "archive"; event: TicketEvent };
const titles = {
  create: "Create event",
  edit: "Edit event",
  seats: "Add seats",
  archive: "Archive event?",
};

export function AdminPage() {
  const { session } = useAuth();
  if (session?.user.role !== "admin") {
    return (
      <section className="surface empty">
        <h1>Administrator access required</h1>
        <p className="muted">Only administrators can manage events.</p>
        <Link className="button button-primary" to="/events">
          Browse upcoming events
        </Link>
      </section>
    );
  }
  return <Dashboard />;
}

function Dashboard() {
  const { request } = useAuth();
  const events = useResource<EventList>("/events");
  const [action, setAction] = useState<AdminAction | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [pending, setPending] = useState(false);

  function open(action: AdminAction) {
    setError("");
    setSuccess("");
    setAction(action);
  }

  function applyEvent(event: TicketEvent) {
    if (!events.data) {
      events.reload();
      return;
    }
    events.update(({ events }) => {
      const rest = events.filter(({ id }) => id !== event.id);
      if (Date.parse(event.startsAt) > Date.now()) rest.push(event);
      rest.sort(
        (left, right) =>
          Date.parse(left.startsAt) - Date.parse(right.startsAt) ||
          left.id.localeCompare(right.id),
      );
      return { events: rest };
    });
  }

  async function mutate(operation: () => Promise<void>, message: string) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      await operation();
      setSuccess(message);
      setAction(null);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setPending(false);
    }
  }

  function save(values: Partial<EventFields>) {
    if (action?.kind !== "create" && action?.kind !== "edit") return;
    const edit = action.kind === "edit";
    void mutate(
      async () => {
        const path = edit
          ? `/events/${encodeURIComponent(action.event.id)}`
          : "/events";
        const { event } = await request<{ event: TicketEvent }>(path, {
          method: edit ? "PUT" : "POST",
          body: values,
        });
        applyEvent(event);
      },
      edit ? "Event updated." : "Event created.",
    );
  }

  function addSeats(form: FormEvent<HTMLFormElement>) {
    form.preventDefault();
    if (action?.kind !== "seats" || pending) return;
    const raw = String(new FormData(form.currentTarget).get("seats") ?? "");
    const seats = Number(raw);
    if (
      !/^\d+$/.test(raw) ||
      !Number.isSafeInteger(seats) ||
      seats < 1 ||
      seats > 1_000_000
    ) {
      setError("Enter a whole number of seats from 1 to 1,000,000.");
      return;
    }
    void mutate(async () => {
      const { event } = await request<{ event: TicketEvent }>(
        `/events/${encodeURIComponent(action.event.id)}/add-seats`,
        {
          method: "POST",
          body: { seats },
        },
      );
      applyEvent(event);
    }, "Seats added.");
  }

  function archive() {
    if (action?.kind !== "archive") return;
    const { id } = action.event;
    void mutate(async () => {
      await request<void>(`/events/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      events.update(({ events }) => ({
        events: events.filter((event) => event.id !== id),
      }));
    }, "Event archived.");
  }

  return (
    <div className="page-stack">
      <header className="page-heading admin-heading">
        <div>
          <h1>Admin dashboard</h1>
          <p className="muted">Manage upcoming events and ticket inventory.</p>
        </div>
        <button
          className="button button-primary"
          type="button"
          onClick={() => open({ kind: "create" })}
        >
          New event
        </button>
      </header>
      {success && (
        <p className="notice notice-success" role="status">
          {success}
        </p>
      )}
      <Feedback
        loading={events.loading}
        error={events.error}
        label="events"
        retry={events.reload}
      >
        {events.data?.events.length ? (
          <div className="event-grid admin-grid">
            {events.data.events.map((event) => (
              <EventCard key={event.id} event={event}>
                <div className="button-row">
                  <button
                    className="button button-quiet"
                    type="button"
                    aria-label={`Edit ${event.name}`}
                    onClick={() => open({ kind: "edit", event })}
                  >
                    Edit
                  </button>
                  <button
                    className="button button-quiet"
                    type="button"
                    aria-label={`Add seats to ${event.name}`}
                    onClick={() => open({ kind: "seats", event })}
                  >
                    Add seats
                  </button>
                  <button
                    className="button button-quiet"
                    type="button"
                    aria-label={`Archive ${event.name}`}
                    onClick={() => open({ kind: "archive", event })}
                  >
                    Archive
                  </button>
                </div>
              </EventCard>
            ))}
          </div>
        ) : (
          <p className="surface empty muted">No upcoming events to manage.</p>
        )}
      </Feedback>
      {action && (
        <Dialog
          title={titles[action.kind]}
          pending={pending}
          onClose={() => setAction(null)}
        >
          {(action.kind === "create" || action.kind === "edit") && (
            <EventForm
              event={action.kind === "edit" ? action.event : undefined}
              pending={pending}
              error={error}
              onSave={save}
            />
          )}
          {action.kind === "seats" && (
            <form className="form-stack" noValidate onSubmit={addSeats}>
              <p>
                Add seats to <strong>{action.event.name}</strong>.
              </p>
              <label>
                Seat quantity
                <input name="seats" type="number" min="1" step="1" required />
              </label>
              {error && (
                <p className="notice notice-error" role="alert">
                  {error}
                </p>
              )}
              <button
                className="button button-primary"
                type="submit"
                disabled={pending}
              >
                {pending ? "Adding seats…" : "Add seats"}
              </button>
            </form>
          )}
          {action.kind === "archive" && (
            <div className="section-stack">
              <p>
                <strong>{action.event.name}</strong> will be removed from event
                discovery. Existing bookings will remain in booking history.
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
                  onClick={() => setAction(null)}
                >
                  Keep event
                </button>
                <button
                  className="button button-danger"
                  type="button"
                  disabled={pending}
                  onClick={archive}
                >
                  {pending ? "Archiving…" : "Confirm archive"}
                </button>
              </div>
            </div>
          )}
        </Dialog>
      )}
    </div>
  );
}
