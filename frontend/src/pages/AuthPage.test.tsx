import { fireEvent, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import {
  json,
  mockFetch,
  openPage,
  problem,
  session,
  sessionKey,
} from "../test/fixtures";

it("redirects protected routes to sign in and restores the requested page after login", async () => {
  const loggedIn = session();
  const fetch = mockFetch()
    .mockResolvedValueOnce(json(loggedIn))
    .mockResolvedValue(json({ bookings: [] }));
  openPage("/bookings");
  expect(screen.getByRole("heading", { name: "Sign in" })).toBeVisible();
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "casey@example.test" },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "sample-pass" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  expect(
    await screen.findByRole("link", { name: "My bookings", current: "page" }),
  ).toHaveAttribute("aria-current", "page");
  expect(fetch).toHaveBeenCalledWith(
    "/api/auth/login",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({
        email: "casey@example.test",
        password: "sample-pass",
      }),
    }),
  );
  expect(JSON.parse(sessionStorage.getItem(sessionKey) ?? "")).toEqual(
    loggedIn,
  );
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeVisible();
  expect(sessionStorage.getItem(sessionKey)).toBeNull();
});

it("validates registration and sends only documented fields", async () => {
  const fetch = mockFetch()
    .mockResolvedValueOnce(json(session(), 201))
    .mockResolvedValue(json({ events: [] }));
  openPage("/register");
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Enter your name");
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: " Casey " },
  });
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "casey@example.test" },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "short" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  expect(screen.getByRole("alert")).toHaveTextContent("at least 8");
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "sample-pass" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  expect(
    await screen.findByRole("link", {
      name: "Explore events",
      current: "page",
    }),
  ).toHaveAttribute("aria-current", "page");
  expect(fetch).toHaveBeenCalledWith(
    "/api/auth/register",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({
        name: "Casey",
        email: "casey@example.test",
        password: "sample-pass",
      }),
    }),
  );
});

it("shows pending and rejected login states without storing a session", async () => {
  let respond!: (value: Response) => void;
  const fetch = mockFetch().mockReturnValue(
    new Promise((resolve) => {
      respond = resolve;
    }),
  );
  openPage("/login");
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "casey@example.test" },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "sample-pass" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  expect(screen.getByRole("button", { name: "Signing in…" })).toBeDisabled();
  respond(problem("Email or password is incorrect.", 401));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Email or password is incorrect.",
  );
  expect(sessionStorage.getItem(sessionKey)).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("clears an expired session before loading protected content", () => {
  const fetch = mockFetch();
  openPage("/events", session("user", -1));
  expect(screen.getByRole("heading", { name: "Sign in" })).toBeVisible();
  expect(sessionStorage.getItem(sessionKey)).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});
