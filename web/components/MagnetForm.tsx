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
    <section className="mx-auto mt-8 w-full max-w-3xl border border-neutral-700 p-6">
      <form className="flex flex-col gap-3 sm:flex-row" onSubmit={submit}>
        <input
          aria-label="Magnet link"
          className="min-w-0 flex-1 border border-neutral-700 bg-neutral-900 px-3 py-2 text-neutral-100 outline-none focus:border-neutral-400"
          disabled={submitting}
          onChange={(event) => setMagnet(event.currentTarget.value)}
          placeholder="magnet:?xt=urn:btih:..."
          required
          type="text"
          value={magnet}
        />
        <button
          className="border border-neutral-500 px-4 py-2 text-neutral-100 hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={submitting}
          type="submit"
        >
          {submitting ? "Adding..." : "add"}
        </button>
      </form>
      {error && (
        <p className="mt-4 text-sm text-red-400" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
