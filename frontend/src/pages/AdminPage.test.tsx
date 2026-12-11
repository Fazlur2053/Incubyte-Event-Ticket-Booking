import { fireEvent, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import {
  eventRecord,
  json,
  mockFetch,
  openPage,
  problem,
  session,
} from "../test/fixtures";

it("blocks direct admin navigation and hides the admin link from regular users", () => {
  const fetch = mockFetch();
  openPage("/admin", session());
  expect(
    screen.getByRole("heading", { name: "Administrator access required" }),
  ).toBeVisible();
  expect(screen.queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
  expect(fetch).not.toHaveBeenCalled();
});

it("validates new events and sends exactly the API event fields", async () => {
  const created = eventRecord({
    id: "new",
    name: "Banyan Jazz",
    code: "JAZZ-1",
  });
  const fetch = mockFetch()
    .mockResolvedValueOnce(json({ events: [] }))
    .mockResolvedValueOnce(json({ event: created }, 201));
  openPage("/admin", session("admin"));
  expect(screen.getByRole("link", { name: "Admin" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(
    await screen.findByText("No upcoming events to manage."),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "New event" }));
  const dialog = within(screen.getByRole("dialog", { name: "Create event" }));
  fireEvent.click(dialog.getByRole("button", { name: "Create event" }));
  expect(dialog.getByRole("alert")).toHaveTextContent(
    "Enter a valid event code",
  );
  expect(fetch).toHaveBeenCalledTimes(1);
  const localStart = "2099-06-10T19:00";
  const values = {
    "Event code": "jazz-1",
    "Event name": "Banyan Jazz",
    Venue: "Orchid Hall",
    Category: "Music",
    "Starts at": localStart,
    "Ticket price": "12.35",
    "Available seats": "5",
  };
  for (const [label, value] of Object.entries(values)) {
    fireEvent.change(dialog.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(dialog.getByRole("button", { name: "Create event" }));
  expect(
    await screen.findByRole("heading", { name: "Banyan Jazz" }),
  ).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent("Event created.");
  const [path, options] = fetch.mock.calls[1];
  expect(path).toBe("/api/events");
  expect(options?.method).toBe("POST");
  expect(JSON.parse(String(options?.body))).toEqual({
    code: "JAZZ-1",
    name: "Banyan Jazz",
    venue: "Orchid Hall",
    category: "Music",
    startsAt: new Date(localStart).toISOString(),
    ticketPrice: 12.35,
    availableSeats: 5,
  });
});

it("edits only changed fields, validates seat increments, and confirms archive", async () => {
  const initial = eventRecord();
  const updated = { ...initial, name: "Midnight Quartet" };
  const fetch = mockFetch()
    .mockResolvedValueOnce(json({ events: [initial] }))
    .mockResolvedValueOnce(json({ event: updated }))
    .mockResolvedValueOnce(json({ event: { ...updated, availableSeats: 8 } }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  openPage("/admin", session("admin"));
  fireEvent.click(
    await screen.findByRole("button", { name: "Edit Midnight Strings" }),
  );
  const edit = within(screen.getByRole("dialog", { name: "Edit event" }));
  expect(edit.getByLabelText("Event name")).toHaveValue("Midnight Strings");
  fireEvent.change(edit.getByLabelText("Event name"), {
    target: { value: "Midnight Quartet" },
  });
  fireEvent.click(edit.getByRole("button", { name: "Save changes" }));
  expect(
    await screen.findByRole("heading", { name: "Midnight Quartet" }),
  ).toBeVisible();
  expect(fetch).toHaveBeenLastCalledWith(
    "/api/events/event-one",
    expect.objectContaining({
      method: "PUT",
      body: JSON.stringify({ name: "Midnight Quartet" }),
    }),
  );

  fireEvent.click(
    screen.getByRole("button", { name: "Add seats to Midnight Quartet" }),
  );
  const seats = within(screen.getByRole("dialog", { name: "Add seats" }));
  fireEvent.change(seats.getByLabelText("Seat quantity"), {
    target: { value: "0" },
  });
  fireEvent.click(seats.getByRole("button", { name: "Add seats" }));
  expect(seats.getByRole("alert")).toHaveTextContent("whole number");
  expect(fetch).toHaveBeenCalledTimes(2);
  fireEvent.change(seats.getByLabelText("Seat quantity"), {
    target: { value: "3" },
  });
  fireEvent.click(seats.getByRole("button", { name: "Add seats" }));
  expect(await screen.findByText("8 seats available")).toBeVisible();
  expect(fetch).toHaveBeenLastCalledWith(
    "/api/events/event-one/add-seats",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ seats: 3 }),
    }),
  );

  fireEvent.click(
    screen.getByRole("button", { name: "Archive Midnight Quartet" }),
  );
  expect(fetch).toHaveBeenCalledTimes(3);
  fireEvent.click(screen.getByRole("button", { name: "Confirm archive" }));
  expect(await screen.findByText("Event archived.")).toBeVisible();
  expect(
    screen.queryByRole("heading", { name: "Midnight Quartet" }),
  ).not.toBeInTheDocument();
  expect(fetch).toHaveBeenLastCalledWith(
    "/api/events/event-one",
    expect.objectContaining({ method: "DELETE" }),
  );
});

it("keeps the event and displays an API permission error when archiving is denied", async () => {
  mockFetch()
    .mockResolvedValueOnce(json({ events: [eventRecord()] }))
    .mockResolvedValueOnce(problem("Administrator access is required.", 403));
  openPage("/admin", session("admin"));
  fireEvent.click(
    await screen.findByRole("button", { name: "Archive Midnight Strings" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Confirm archive" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Administrator access is required.",
  );
  expect(
    screen.getByRole("heading", { name: "Midnight Strings" }),
  ).toBeVisible();
});

it("allows creation and retries the inventory list if its initial request fails", async () => {
  const created = eventRecord({ code: "MUSIC-2", name: "Evening Quartet" });
  const fetch = mockFetch()
    .mockResolvedValueOnce(problem("Events could not be loaded.", 500))
    .mockResolvedValueOnce(json({ event: created }, 201))
    .mockResolvedValueOnce(json({ events: [created] }));
  openPage("/admin", session("admin"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Events could not be loaded.",
  );
  const newEvent = screen.getByRole("button", { name: "New event" });
  expect(newEvent).toBeEnabled();
  fireEvent.click(newEvent);
  const dialog = within(screen.getByRole("dialog", { name: "Create event" }));
  const fields = {
    "Event code": created.code,
    "Event name": created.name,
    Venue: created.venue,
    Category: created.category,
    "Starts at": "2099-06-10T19:00",
    "Ticket price": "12.35",
    "Available seats": "5",
  };
  for (const [label, value] of Object.entries(fields)) {
    fireEvent.change(dialog.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(dialog.getByRole("button", { name: "Create event" }));
  expect(
    await screen.findByRole("heading", { name: created.name }),
  ).toBeVisible();
  expect(fetch.mock.calls.map(([path, init]) => [path, init?.method])).toEqual([
    ["/api/events", "GET"],
    ["/api/events", "POST"],
    ["/api/events", "GET"],
  ]);
});
