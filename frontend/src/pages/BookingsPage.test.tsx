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

it("loads history with snapshot totals and offers cancellation only to eligible bookings", async () => {
  let respond!: (value: Response) => void;
  const fetch = mockFetch().mockReturnValue(
    new Promise((resolve) => {
      respond = resolve;
    }),
  );
  openPage("/bookings", session());
  expect(screen.getByRole("status")).toHaveTextContent("Loading bookings");
  respond(
    json({
      bookings: [
        bookingRecord({
          event: { ...eventRecord({ ticketPrice: 99 }), archived: true },
        }),
        bookingRecord({
          id: "cancelled",
          event: { ...eventRecord({ name: "Other show" }), archived: false },
          status: "cancelled",
          canCancel: false,
        }),
        bookingRecord({
          id: "started",
          event: {
            ...eventRecord({
              name: "Past show",
              startsAt: "2020-01-01T00:00:00Z",
            }),
            archived: false,
          },
          canCancel: true,
        }),
      ],
    }),
  );
  expect(
    await screen.findByRole("heading", { name: "Midnight Strings" }),
  ).toBeVisible();
  expect(screen.getByText("Archived event")).toBeVisible();
  expect(screen.getByText("Cancelled", { exact: true })).toBeVisible();
  expect(screen.getAllByText("₹24.70")).toHaveLength(3);
  expect(
    screen.getAllByRole("button", { name: /Cancel booking for/ }),
  ).toHaveLength(1);
  expect(fetch.mock.calls[0][0]).toBe("/api/bookings/me");
});

it("requires confirmation, then updates the history from the cancellation response", async () => {
  const fetch = mockFetch()
    .mockResolvedValueOnce(json({ bookings: [bookingRecord()] }))
    .mockResolvedValueOnce(
      json({
        booking: bookingRecord({
          status: "cancelled",
          canCancel: false,
          cancelledAt: "2099-06-01T10:00:00Z",
        }),
      }),
    );
  openPage("/bookings", session());
  const cancel = await screen.findByRole("button", {
    name: "Cancel booking for Midnight Strings",
  });
  fireEvent.click(cancel);
  let dialog = within(screen.getByRole("dialog", { name: "Cancel booking?" }));
  fireEvent.click(dialog.getByRole("button", { name: "Keep booking" }));
  expect(fetch).toHaveBeenCalledTimes(1);
  fireEvent.click(cancel);
  dialog = within(screen.getByRole("dialog", { name: "Cancel booking?" }));
  fireEvent.click(dialog.getByRole("button", { name: "Confirm cancellation" }));
  expect(await screen.findByText("Booking cancelled.")).toBeVisible();
  expect(screen.getByText("Cancelled", { exact: true })).toBeVisible();
  expect(
    screen.queryByRole("button", { name: /Cancel booking for/ }),
  ).not.toBeInTheDocument();
  expect(fetch).toHaveBeenLastCalledWith(
    "/api/bookings/booking-one/cancel",
    expect.objectContaining({ method: "POST" }),
  );
});

it("keeps history intact if cancellation fails", async () => {
  mockFetch()
    .mockResolvedValueOnce(json({ bookings: [bookingRecord()] }))
    .mockResolvedValueOnce(problem("Could not cancel this booking.", 500));
  openPage("/bookings", session());
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Cancel booking for Midnight Strings",
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Confirm cancellation" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Could not cancel this booking.",
  );
  expect(screen.getByText("Confirmed", { exact: true })).toBeVisible();
});

it("offers a route to events when the user has no bookings", async () => {
  mockFetch().mockResolvedValue(json({ bookings: [] }));
  openPage("/bookings", session());
  expect(await screen.findByText("You have no bookings yet.")).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Browse upcoming events" }),
  ).toHaveAttribute("href", "/events");
});

it("prevents a duplicate cancellation while refreshing an out-of-date booking", async () => {
  let respond!: (value: Response) => void;
  mockFetch()
    .mockResolvedValueOnce(json({ bookings: [bookingRecord()] }))
    .mockResolvedValueOnce(
      problem("This booking has already been cancelled.", 409),
    )
    .mockReturnValueOnce(
      new Promise((resolve) => {
        respond = resolve;
      }),
    );
  openPage("/bookings", session());
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Cancel booking for Midnight Strings",
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Confirm cancellation" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "already been cancelled",
  );
  expect(
    screen.getByRole("button", { name: "Confirm cancellation" }),
  ).toBeDisabled();
  respond(
    json({
      bookings: [bookingRecord({ status: "cancelled", canCancel: false })],
    }),
  );
  expect(await screen.findByText("Cancelled", { exact: true })).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Confirm cancellation" }),
  ).toBeDisabled();
});
