import { Link, NavLink, Outlet } from "react-router";
import { useAuth } from "../auth/AuthContext";

export function Layout() {
  const { session, signOut } = useAuth();
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="site-header">
        <div className="page-width site-header-inner">
          <Link className="wordmark" to={session ? "/events" : "/login"}>
            <span className="brand-mark" aria-hidden="true">
              ✦
            </span>{" "}
            Afterlight
          </Link>
          {session && (
            <>
              <nav className="top-nav" aria-label="Main navigation">
                <NavLink to="/events">Explore events</NavLink>
                <NavLink to="/bookings">My bookings</NavLink>
                {session.user.role === "admin" && (
                  <NavLink to="/admin">Admin</NavLink>
                )}
              </nav>
              <button
                className="button button-quiet sign-out"
                type="button"
                onClick={signOut}
              >
                Sign out
              </button>
            </>
          )}
        </div>
      </header>
      <main className="page-width page-content" id="main-content" tabIndex={-1}>
        <Outlet />
      </main>
    </>
  );
}
