import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { apiRequest, errorMessage } from "../api/client";
import type { Session } from "../api/types";
import { useAuth } from "../auth/AuthContext";

export function AuthPage({ register = false }: { register?: boolean }) {
  const { session, signIn, expired } = useAuth();
  const { state } = useLocation();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const title = register ? "Create account" : "Sign in";
  const from =
    typeof state?.from === "string" &&
    /^\/(events|bookings|admin)(?:[?#]|$)/.test(state.from)
      ? state.from
      : "/events";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const bytes = new TextEncoder().encode(password).length;

    if (register && (!name || name.length > 100))
      return setError("Enter your name (up to 100 characters).");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
      return setError("Enter a valid email address.");
    if (!password) return setError("Enter your password.");
    if (register && bytes < 8)
      return setError("Use a password of at least 8 bytes.");
    if (bytes > 72) return setError("Use a password of no more than 72 bytes.");

    setError("");
    setPending(true);
    try {
      const next = await apiRequest<Session>(
        register ? "/auth/register" : "/auth/login",
        {
          method: "POST",
          body: { ...(register && { name }), email, password },
        },
      );
      signIn(next);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setPending(false);
    }
  }

  if (session) return <Navigate to={from} replace />;
  return (
    <section className="auth-layout">
      <div className="auth-hero">
        <div>
          <h1>Event Ticket Booking</h1>
          <p>
            Find upcoming events, book tickets, and manage your reservations in
            one place.
          </p>
        </div>
      </div>
      <div className="surface auth-panel">
        <h2>{title}</h2>
        <p className="muted">
          {register
            ? "Create an account to explore upcoming events."
            : "Sign in to explore events and manage your bookings."}
        </p>
        {expired && !register && (
          <p className="notice" role="status">
            Your session expired. Sign in again to continue.
          </p>
        )}
        <form noValidate onSubmit={submit} className="form-stack">
          {register && (
            <label>
              Name
              <input name="name" autoComplete="name" required maxLength={100} />
            </label>
          )}
          <label>
            Email
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={register ? "new-password" : "current-password"}
              required
            />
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
            {pending ? (register ? "Creating account…" : "Signing in…") : title}
          </button>
        </form>
        <p className="muted">
          {register ? "Already have an account? " : "New to Afterlight? "}
          <Link
            className="text-link"
            to={register ? "/login" : "/register"}
            state={state}
          >
            {register ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </div>
    </section>
  );
}
