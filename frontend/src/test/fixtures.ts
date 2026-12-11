import { render } from "@testing-library/react";
import { createElement } from "react";
import { vi } from "vitest";
import { App } from "../App";

export const sessionKey = "afterlight.session";
export const person = {
  id: "test-user",
  name: "Casey",
  email: "casey@example.test",
  role: "user",
};

export function session(role = "user", expiresIn = 3600) {
  const part = (value: object) =>
    btoa(JSON.stringify(value)).replace(/=+$/, "");
  return {
    user: { ...person, role },
    token: [
      part({ alg: "HS256" }),
      part({ exp: Date.now() / 1000 + expiresIn }),
      crypto.randomUUID(),
    ].join("."),
  };
}

export function openPage(path: string, signedIn?: ReturnType<typeof session>) {
  window.history.replaceState(null, "", path);
  if (signedIn) sessionStorage.setItem(sessionKey, JSON.stringify(signedIn));
  return render(createElement(App));
}

export function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function problem(message: string, status = 400) {
  return json({ error: { code: "TEST_ERROR", message } }, status);
}

export function mockFetch() {
  const fetch = vi.fn<typeof globalThis.fetch>();
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

export function eventRecord(overrides = {}) {
  return {
    id: "event-one",
    code: "NIGHT-01",
    name: "Midnight Strings",
    venue: "Orchid Hall",
    category: "Music",
    startsAt: "2099-06-10T13:30:00.000Z",
    ticketPrice: 12.35,
    availableSeats: 5,
    ...overrides,
  };
}

export function bookingRecord(overrides = {}) {
  return {
    id: "booking-one",
    eventId: "event-one",
    userId: person.id,
    event: { ...eventRecord(), archived: false },
    tickets: 2,
    ticketPrice: 12.35,
    totalPrice: 24.7,
    bookedAt: "2099-06-01T09:00:00.000Z",
    status: "confirmed",
    cancelledAt: null,
    canCancel: true,
    ...overrides,
  };
}
