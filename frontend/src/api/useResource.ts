import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { errorMessage } from "./client";

export function useResource<T>(path: string) {
  const { request } = useAuth();
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{
    path: string;
    version: number;
    data?: T;
    error?: string;
  }>();
  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    const abort = new AbortController();
    request<T>(path, { signal: abort.signal }).then(
      (data) => {
        if (!abort.signal.aborted) setResult({ path, version, data });
      },
      (error) => {
        if (!abort.signal.aborted)
          setResult({ path, version, error: errorMessage(error) });
      },
    );
    return () => abort.abort();
  }, [path, request, version]);

  const current =
    result?.path === path && result.version === version ? result : undefined;
  function update(transform: (data: T) => T) {
    setResult((previous) =>
      previous?.path === path &&
      previous.version === version &&
      previous.data !== undefined
        ? { ...previous, data: transform(previous.data) }
        : previous,
    );
  }
  return {
    data: current?.data,
    error: current?.error,
    loading: !current,
    reload,
    update,
  };
}
