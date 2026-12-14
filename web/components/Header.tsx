import { useState } from "react";
import { ApiError, api } from "../lib/api";
import type { Notify } from "./ToastContainer";

type HeaderProps = {
  notify: Notify;
  onSignedOut: () => void;
};

export default function Header({ notify, onSignedOut }: HeaderProps) {
  const [loggingOut, setLoggingOut] = useState(false);

  async function logout() {
    setLoggingOut(true);
    try {
      await api<{ ok: true }>("/api/auth/logout", { method: "POST" });
      onSignedOut();
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        onSignedOut();
      } else {
        notify(
          error instanceof Error ? error.message : "Logout failed",
          "error",
        );
      }
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="flex items-center justify-between gap-4">
      <h1 className="text-2xl font-bold tracking-tight">
        <span className="text-accent">&gt;</span> seedr
        <span className="cursor-blink text-accent">_</span>
      </h1>
      <div className="flex items-center gap-4 text-sm text-muted">
        <span className="hidden sm:inline">cloud torrent · files / tasks</span>
        <button
          className="btn"
          disabled={loggingOut}
          onClick={() => void logout()}
          type="button"
        >
          {loggingOut ? "signing out…" : "logout"}
        </button>
      </div>
    </header>
  );
}
