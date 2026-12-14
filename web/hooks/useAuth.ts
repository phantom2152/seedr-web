import { useCallback, useEffect, useState } from "react";
import { ApiError, api } from "../lib/api";

export type AuthState =
  | "loading"
  | "unauthenticated"
  | "authenticated"
  | "error";

export function useAuth() {
  const [state, setState] = useState<AuthState>("loading");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api<{ ok: true }>("/api/auth/me")
      .then(() => {
        if (active) {
          setState("authenticated");
        }
      })
      .catch((cause: unknown) => {
        if (!active) {
          return;
        }

        if (cause instanceof ApiError && cause.status === 401) {
          setState("unauthenticated");
          return;
        }

        setError(cause instanceof Error ? cause.message : "Request failed");
        setState("error");
      });

    return () => {
      active = false;
    };
  }, [attempt]);

  useEffect(() => {
    if (state === "unauthenticated") {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
    }
  }, [state]);

  const markAuthenticated = useCallback(() => setState("authenticated"), []);
  const markUnauthenticated = useCallback(
    () => setState("unauthenticated"),
    [],
  );
  const retry = useCallback(() => {
    setError("");
    setState("loading");
    setAttempt((current) => current + 1);
  }, []);

  return { state, error, markAuthenticated, markUnauthenticated, retry };
}
