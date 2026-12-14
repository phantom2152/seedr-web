import { useState, type FormEvent } from "react";
import { ApiError, api } from "../lib/api";
import type { AddedTask } from "../hooks/useTasks";
import type { Notify } from "./ToastContainer";

type MagnetFormProps = {
  onUnauthorized: () => void;
  onAdded: (task: AddedTask) => void;
  notify: Notify;
};

export default function MagnetForm({
  onUnauthorized,
  onAdded,
  notify,
}: MagnetFormProps) {
  const [magnet, setMagnet] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const task = await api<AddedTask>("/api/tasks", {
        method: "POST",
        body: JSON.stringify({ magnet }),
      });
      setMagnet("");
      onAdded(task);
      notify(`Torrent added: ${task.title}`);
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        onUnauthorized();
        return;
      }

      const message =
        error instanceof Error ? error.message : "Unable to add magnet";
      if (error instanceof ApiError && error.status === 400) {
        setError(message);
      } else {
        notify(message, "error");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <form className="flex gap-3" onSubmit={submit}>
        <label className="field flex min-w-0 flex-1 items-center gap-3 px-4 py-3">
          <span aria-hidden="true" className="text-accent">
            $
          </span>
          <input
            aria-label="Magnet link"
            className="min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-dim"
            disabled={submitting}
            onChange={(event) => setMagnet(event.currentTarget.value)}
            placeholder="magnet:?xt=urn:btih:..."
            required
            type="text"
            value={magnet}
          />
        </label>
        <button
          className="btn btn-primary px-6"
          disabled={submitting}
          type="submit"
        >
          {submitting ? "adding…" : "add ↵"}
        </button>
      </form>
      {error && (
        <p className="mt-3 text-sm text-bad" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
