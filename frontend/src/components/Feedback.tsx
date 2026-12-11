import type { ReactNode } from "react";

export function Feedback({
  loading,
  error,
  label,
  retry,
  children,
}: {
  loading: boolean;
  error?: string;
  label: string;
  retry: () => void;
  children: ReactNode;
}) {
  if (loading)
    return (
      <div className="surface empty" role="status">
        <span className="loading-dot" aria-hidden="true" /> Loading {label}…
      </div>
    );
  if (error)
    return (
      <div className="surface empty">
        <p className="notice notice-error" role="alert">
          {error}
        </p>
        <button className="button button-quiet" type="button" onClick={retry}>
          Try again
        </button>
      </div>
    );
  return children;
}
