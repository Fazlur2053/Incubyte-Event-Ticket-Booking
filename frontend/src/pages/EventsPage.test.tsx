import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";
import {
  eventRecord,
  json,
  mockFetch,
  openPage,
  problem,
  session,
  sessionKey,
} from "../test/fixtures";

it("loads protected upcoming events and renders their details and seat counts", async () => {
  let respond!: (value: Response) => void;
  const loggedIn = session();
  const fetch = mockFetch().mockReturnValue(
    new Promise((resolve) => {
      respond = resolve;
    }),
  );
  openPage("/events", loggedIn);
  expect(screen.getByRole("status")).toHaveTextContent("Loading events");
  respond(json({ events: [eventRecord()] }));
  expect(
    await screen.findByRole("heading", { name: "Midnight Strings" }),
  ).toBeVisible();
  expect(screen.getByText("Orchid Hall")).toBeVisible();
  expect(screen.getByText("5 seats available")).toBeVisible();
  expect(fetch).toHaveBeenCalledWith(
    "/api/events",
    expect.objectContaining({
      headers: expect.objectContaining({
        Authorization: `Bearer ${loggedIn.token}`,
      }),
    }),
  );
});

it("combines search, category, inclusive dates and price bounds, then resets", async () => {
  const fetch = mockFetch()
    .mockResolvedValueOnce(json({ events: [eventRecord()] }))
    .mockResolvedValueOnce(json({ events: [] }))
    .mockResolvedValueOnce(json({ events: [eventRecord()] }));
  openPage("/events", session());
  await screen.findByRole("heading", { name: "Midnight Strings" });
  const set = (name: string, value: string) =>
    fireEvent.change(screen.getByLabelText(name), { target: { value } });
  set("Search by name or venue", " Orchid ");
  set("Category", "Music");
  set("From date", "2099-06-10");
  set("To date", "2099-06-11");
  set("Min price", "10");
  set("Max price", "25");
  fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
  expect(
    await screen.findByText("No events match your filters."),
  ).toBeVisible();
  const url = new URL(String(fetch.mock.calls[1][0]), "http://localhost");
  expect(url.pathname).toBe("/api/events/search");
  expect(Object.fromEntries(url.searchParams)).toEqual({
    q: "Orchid",
    category: "Music",
    from: new Date("2099-06-10T00:00:00").toISOString(),
    to: new Date("2099-06-11T23:59:59.999").toISOString(),
    minPrice: "10",
    maxPrice: "25",
  });
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(
    await screen.findByRole("heading", { name: "Midnight Strings" }),
  ).toBeVisible();
  expect(fetch.mock.calls[2][0]).toBe("/api/events");
  expect(screen.getByLabelText("Search by name or venue")).toHaveValue("");
});

it("blocks reversed price bounds and lets users retry a failed request", async () => {
  const fetch = mockFetch()
    .mockResolvedValueOnce(problem("Events are temporarily unavailable.", 500))
    .mockResolvedValueOnce(json({ events: [] }));
  openPage("/events", session());
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Events are temporarily unavailable.",
  );
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(
    await screen.findByText("No upcoming events are available."),
  ).toBeVisible();
  fireEvent.change(screen.getByLabelText("Min price"), {
    target: { value: "30" },
  });
  fireEvent.change(screen.getByLabelText("Max price"), {
    target: { value: "15" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Minimum price cannot exceed maximum price",
  );
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("clears the session and returns to sign in after a protected request returns 401", async () => {
  mockFetch().mockResolvedValue(problem("Provide a valid bearer token.", 401));
  openPage("/events", session());
  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent("Your session expired");
  await waitFor(() => expect(sessionStorage.getItem(sessionKey)).toBeNull());
});
