import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { ApiError, apiRequest, type ApiOptions } from "../api/client";
import type { Session } from "../api/types";

const key = "afterlight.session";

interface AuthState {
  session: Session | null;
  expired: boolean;
  signIn: (session: Session) => void;
  signOut: () => void;
  request: <T>(path: string, options?: Omit<ApiOptions, "token">) => Promise<T>;
}

const AuthContext = createContext<AuthState | null>(null);

function expiresAt(token: string) {
  try {
    const segment = token
      .split(".")[1]
      .replaceAll("-", "+")
      .replaceAll("_", "/");
    const { exp } = JSON.parse(atob(segment));
    return typeof exp === "number" && Number.isFinite(exp) ? exp * 1000 : 0;
  } catch {
    return 0;
  }
}

function storedSession(): Session | null {
  try {
    const session = JSON.parse(
      sessionStorage.getItem(key) ?? "null",
    ) as Session | null;
    if (
      typeof session?.user?.id === "string" &&
      typeof session.user.name === "string" &&
      typeof session.user.email === "string" &&
      ["user", "admin"].includes(session.user.role) &&
      typeof session.token === "string" &&
      expiresAt(session.token) > Date.now()
    ) {
      return session;
    }
  } catch {
    // A blocked or unavailable session store still allows in-memory sign-in.
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(storedSession);
  const [expired, setExpired] = useState(false);
  const token = session?.token;

  useEffect(() => {
    try {
      if (session) sessionStorage.setItem(key, JSON.stringify(session));
      else sessionStorage.removeItem(key);
    } catch {
      // The in-memory session remains usable.
    }
  }, [session]);

  const invalidate = useCallback((staleToken: string) => {
    setSession((current) => (current?.token === staleToken ? null : current));
    setExpired(true);
  }, []);

  useEffect(() => {
    if (!token) return;
    const remaining = expiresAt(token) - Date.now();
    if (remaining <= 0) {
      invalidate(token);
      return;
    }
    const timer = window.setTimeout(
      () => invalidate(token),
      Math.min(remaining, 2_147_483_647),
    );
    return () => window.clearTimeout(timer);
  }, [invalidate, token]);

  const request = useCallback(
    async <T,>(path: string, options?: Omit<ApiOptions, "token">) => {
      if (!token) throw new ApiError(401, "Sign in to continue.");
      if (expiresAt(token) <= Date.now()) {
        invalidate(token);
        throw new ApiError(401, "Your session expired. Sign in again.");
      }
      try {
        return await apiRequest<T>(path, { ...options, token });
      } catch (error) {
        if (
          error instanceof ApiError &&
          error.status === 401 &&
          !options?.signal?.aborted
        ) {
          invalidate(token);
        }
        throw error;
      }
    },
    [invalidate, token],
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        expired,
        request,
        signIn(next) {
          setExpired(false);
          setSession(next);
        },
        signOut() {
          setExpired(false);
          setSession(null);
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("Authentication provider is missing.");
  return auth;
}
