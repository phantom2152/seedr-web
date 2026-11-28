import { useState } from "react";
import { formatBytes } from "../lib/format";
import type { Task } from "../hooks/useTasks";

type TaskListProps = {
  tasks: Task[];
  loading: boolean;
  warning: string;
  requestError: string;
  onRetry: () => void;
  onCancel: (id: number) => Promise<void>;
};

export default function TaskList({
  tasks,
  loading,
  warning,
  requestError,
  onRetry,
  onCancel,
}: TaskListProps) {
  const [cancelError, setCancelError] = useState("");
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const visibleTasks = tasks.filter((task) => task.state !== "finished");

  async function cancel(task: Task) {
    if (!window.confirm(`Cancel "${task.name ?? "this task"}"?`)) {
      return;
    }

    setCancelError("");
    setCancellingId(task.id);
    try {
      await onCancel(task.id);
    } catch (error: unknown) {
      setCancelError(error instanceof Error ? error.message : "Unable to cancel task");
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <section className="mx-auto mt-8 w-full max-w-3xl">
      <div className="mb-4 flex items-center justify-between border-b border-neutral-700 pb-3">
        <h2 className="text-lg font-bold">Tasks</h2>
        {loading && <span className="text-sm text-neutral-500">Refreshing...</span>}
      </div>
      {warning && (
        <p className="mb-4 border border-amber-800 p-3 text-sm text-amber-300" role="alert">
          {warning}
        </p>
      )}
      {requestError && (
        <div className="mb-4 flex items-center justify-between border border-red-900 p-3 text-sm text-red-400">
          <p role="alert">{requestError}</p>
          <button
            className="ml-4 border border-neutral-600 px-3 py-1 text-neutral-100 hover:bg-neutral-800"
            onClick={onRetry}
            type="button"
          >
            retry
          </button>
        </div>
      )}
      {cancelError && (
        <p className="mb-4 text-sm text-red-400" role="alert">
          {cancelError}
        </p>
      )}
      {visibleTasks.length > 0 && (
        <ul className="divide-y divide-neutral-800 border-y border-neutral-800">
          {visibleTasks.map((task) => {
            const progress = Math.min(100, Math.max(0, task.progress ?? 0));
            const size =
              task.size === null || task.size === 0
                ? "unknown"
                : formatBytes(task.size);

            return (
              <li className="py-4" key={task.id}>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <h3 className="break-words font-bold">
                      {task.name ?? "Untitled task"}
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-neutral-400">
                      <span>{task.state ?? "unknown"}</span>
                      <span>{size}</span>
                      <span>{progress}%</span>
                    </div>
                    <div
                      aria-label={`Progress: ${progress}%`}
                      className="mt-3 h-2 border border-neutral-700"
                      role="progressbar"
                      aria-valuemax={100}
                      aria-valuemin={0}
                      aria-valuenow={progress}
                    >
                      <div
                        className="h-full bg-neutral-400"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    {task.error && (
                      <p className="mt-2 text-sm text-red-400">{task.error}</p>
                    )}
                  </div>
                  {task.state === "running" && (
                    <button
                      className="shrink-0 border border-neutral-600 px-3 py-1 text-sm hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
                      disabled={cancellingId !== null}
                      onClick={() => void cancel(task)}
                      type="button"
                    >
                      {cancellingId === task.id ? "Cancelling..." : "Cancel"}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
