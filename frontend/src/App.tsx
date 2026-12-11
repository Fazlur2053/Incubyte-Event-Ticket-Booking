import {
  BrowserRouter,
  Link,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { Layout } from "./components/Layout";
import { AdminPage } from "./pages/AdminPage";
import { AuthPage } from "./pages/AuthPage";
import { BookingsPage } from "./pages/BookingsPage";
import { EventsPage } from "./pages/EventsPage";

function RequireUser() {
  const { session } = useAuth();
  const { pathname, search, hash } = useLocation();
  return session ? (
    <Outlet />
  ) : (
    <Navigate to="/login" state={{ from: pathname + search + hash }} replace />
  );
}

function Home() {
  const { session } = useAuth();
  return <Navigate to={session ? "/events" : "/login"} replace />;
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="login" element={<AuthPage key="login" />} />
            <Route
              path="register"
              element={<AuthPage register key="register" />}
            />
            <Route element={<RequireUser />}>
              <Route path="events" element={<EventsPage />} />
              <Route path="bookings" element={<BookingsPage />} />
              <Route path="admin" element={<AdminPage />} />
              <Route
                path="*"
                element={
                  <section className="surface empty">
                    <h1>Page not found</h1>
                    <Link className="text-link" to="/events">
                      Return to events
                    </Link>
                  </section>
                }
              />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
