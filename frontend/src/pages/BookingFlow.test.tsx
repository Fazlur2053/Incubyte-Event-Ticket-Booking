import { fireEvent, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import {
  bookingRecord,
  eventRecord,
  json,
  mockFetch,
  openPage,
  problem,
  session,
} from "../test/fixtures";

it("disables booking for sold-out and started events", async () => {
  mockFetch().mockResolvedValue(
    json({
      events: [
        eventRecord({ name: "Sold-out show", availableSeats: 0 }),
        eventRecord({
          id: "past",
          name: "Past show",
          startsAt: "2020-01-01T00:00:00Z",
        }),
      ],
    }),
  );
  openPage("/events", session());
  expect(
    await screen.findByRole("button", { name: "Sold-out show: Sold out" }),
  ).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Past show: Event started" }),
  ).toBeDisabled();
});

it("shows event details, validates quantity, and updates inventory after booking", async () => {
  const fetch = mockFetch()
    .mockResolvedValueOnce(json({ events: [eventRecord()] }))
    .mockResolvedValueOnce(
      json(
        {
          booking: bookingRecord({
            event: { ...eventRecord({ availableSeats: 3 }), archived: false },
          }),
        },
        201,
      ),
    );
  openPage("/events", session());
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Book tickets for Midnight Strings",
    }),
  );
  const dialog = within(
    screen.getByRole("dialog", { name: "Midnight Strings" }),
  );
  expect(dialog.getByText("Orchid Hall")).toBeVisible();
  const quantity = dialog.getByLabelText("Ticket quantity");
  fireEvent.change(quantity, { target: { value: "6" } });
  fireEvent.click(dialog.getByRole("button", { name: "Confirm booking" }));
  expect(dialog.getByRole("alert")).toHaveTextContent(
    "whole number from 1 to 5",
  );
  expect(fetch).toHaveBeenCalledTimes(1);
  fireEvent.change(quantity, { target: { value: "2" } });
  expect(dialog.getByText("₹24.70")).toBeVisible();
  fireEvent.click(dialog.getByRole("button", { name: "Confirm booking" }));
  expect(await screen.findByText(/Booking confirmed/)).toBeVisible();
  expect(screen.getByText("3 seats available")).toBeVisible();
  expect(fetch).toHaveBeenLastCalledWith(
    "/api/events/event-one/book",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ tickets: 2 }),
    }),
  );
});

it("shows the server's seat conflict and refreshes the available inventory", async () => {
  const fetch = mockFetch()
    .mockResolvedValueOnce(json({ events: [eventRecord()] }))
    .mockResolvedValueOnce(
      problem("There are not enough available seats.", 409),
    )
    .mockResolvedValueOnce(
      json({ events: [eventRecord({ availableSeats: 0 })] }),
    );
  openPage("/events", session());
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Book tickets for Midnight Strings",
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "There are not enough available seats.",
  );
  expect(
    screen.getByRole("button", { name: "Confirm booking" }),
  ).toBeDisabled();
  expect(fetch.mock.calls[2][0]).toBe("/api/events");
});
