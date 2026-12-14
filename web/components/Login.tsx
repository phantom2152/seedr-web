import { useState, type FormEvent } from "react";
import { api } from "../lib/api";

type LoginProps = {
  onLogin: () => void;
};

export default function Login({ onLogin }: LoginProps) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await api<{ ok: true }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ password }),
      });
      setPassword("");
      onLogin();
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : "Login failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-6 text-fg">
      <form className="panel w-full max-w-sm p-6" onSubmit={submit}>
        <h1 className="text-2xl font-bold tracking-tight">
          <span className="text-accent">&gt;</span> seedr
          <span className="cursor-blink text-accent">_</span>
        </h1>
        <p className="mt-1 text-sm text-muted">sign in to continue</p>
        <label
          className="field mt-6 flex items-center gap-3 px-4 py-3"
          htmlFor="password"
        >
          <span aria-hidden="true" className="text-accent">
            $
          </span>
          <input
            aria-label="Password"
            autoComplete="current-password"
            className="min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-dim"
            disabled={submitting}
            id="password"
            onChange={(event) => setPassword(event.currentTarget.value)}
            placeholder="password"
            required
            type="password"
            value={password}
          />
        </label>
        {error && (
          <p className="mt-4 text-sm text-bad" role="alert">
            {error}
          </p>
        )}
        <button
          className="btn btn-primary mt-4 w-full py-3"
          disabled={submitting}
          type="submit"
        >
          {submitting ? "signing in…" : "sign in ↵"}
        </button>
      </form>
    </main>
  );
}
