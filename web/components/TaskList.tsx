import { useState } from "react";
import { formatBytes } from "../lib/format";
import type { Task } from "../hooks/useTasks";
import { ApiError } from "../lib/api";
import type { Notify } from "./ToastContainer";

type TaskListProps = {
  tasks: Task[];
  loading: boolean;
  warning: string;
  requestError: string;
  onRetry: () => void;
  onCancel: (id: number) => Promise<void>;
  confirm: (message: string, confirmLabel?: string) => Promise<boolean>;
  notify: Notify;
};

function stateClass(state: string | null) {
  if (state === "running") {
    return "text-good";
  }
  if (state && /error|fail|stop/i.test(state)) {
    return "text-bad";
  }
  return "text-muted";
}

export default function TaskList({
  tasks,
  loading,
  warning,
  requestError,
  onRetry,
  onCancel,
  confirm,
  notify,
}: TaskListProps) {
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [dismissedWarning, setDismissedWarning] = useState("");
  const visibleTasks = tasks.filter((task) => task.state !== "finished");
  const showWarning = warning !== "" && warning !== dismissedWarning;

  async function cancel(task: Task) {
    if (!(await confirm(`Cancel "${task.name ?? "this task"}"?`, "Cancel task"))) {
      return;
    }

    setCancellingId(task.id);
    try {
      await onCancel(task.id);
      notify(`Task cancelled: ${task.name ?? task.id}`);
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        return;
      }
      if (error instanceof ApiError && error.status === 404) {
        notify("Task no longer exists.", "error");
        onRetry();
        return;
      }
      notify(
        error instanceof Error ? error.message : "Unable to cancel task",
        "error",
      );
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
        <span>
          tasks <span className="text-dim">·</span> {visibleTasks.length} active
        </span>
        <div className="flex items-center gap-3">
          {loading && <span className="text-dim">refreshing…</span>}
          <button
            className="btn"
            disabled={loading}
            onClick={onRetry}
            type="button"
          >
            refresh
          </button>
        </div>
      </div>

      {showWarning && (
        <div
          className="mt-4 flex items-center justify-between gap-4 rounded-lg border border-warn/40 p-3 text-sm text-warn"
          role="alert"
        >
          <p>{warning}</p>
          <button
            className="btn shrink-0 px-2 py-1 text-xs"
            onClick={() => setDismissedWarning(warning)}
            type="button"
          >
            dismiss
          </button>
        </div>
      )}

      {requestError && (
        <div className="mt-4 flex items-center justify-between gap-4 rounded-lg border border-bad/40 p-3 text-sm text-bad">
          <p role="alert">{requestError}</p>
          <button className="btn shrink-0" onClick={onRetry} type="button">
            retry
          </button>
        </div>
      )}

      <div className="panel mt-4">
        {visibleTasks.length === 0 ? (
          <p className="p-6 text-muted">no active tasks.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[42rem] border-collapse text-left">
              <thead>
                <tr className="text-sm text-muted">
                  <th className="px-5 py-3 font-normal" scope="col">
                    name
                  </th>
                  <th className="px-5 py-3 font-normal" scope="col">
                    state
                  </th>
                  <th className="px-5 py-3 font-normal" scope="col">
                    progress
                  </th>
                  <th className="px-5 py-3 font-normal" scope="col">
                    size
                  </th>
                  <th className="px-5 py-3" scope="col">
                    <span className="sr-only">actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleTasks.map((task) => {
                  const progress = Math.min(
                    100,
                    Math.max(0, task.progress ?? 0),
                  );
                  const size =
                    task.size === null || task.size === 0
                      ? "unknown"
                      : formatBytes(task.size);

                  return (
                    <tr
                      className="border-t border-line hover:bg-hover"
                      key={task.id}
                    >
                      <td className="px-5 py-4 align-top">
                        <div className="flex gap-3">
                          <span aria-hidden="true" className="text-dim">
                            &gt;
                          </span>
                          <span className="min-w-0 break-words">
                            {task.name ?? "Untitled task"}
                          </span>
                        </div>
                        {task.error && (
                          <p className="mt-1 pl-6 text-sm text-bad">
                            {task.error}
                          </p>
                        )}
                      </td>
                      <td
                        className={`px-5 py-4 align-top ${stateClass(task.state)}`}
                      >
                        {task.state ?? "unknown"}
                      </td>
                      <td className="w-64 px-5 py-4 align-top">
                        <div className="flex items-center gap-3">
                          <div
                            aria-label={`Progress for ${task.name ?? "task"}`}
                            aria-valuemax={100}
                            aria-valuemin={0}
                            aria-valuenow={Math.round(progress)}
                            className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"
                            role="progressbar"
                          >
                            <div
                              className="h-full rounded-full bg-accent transition-[width] duration-500"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                          <span className="w-12 text-right tabular-nums text-info">
                            {Math.round(progress)}%
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 align-top text-muted">
                        {size}
                      </td>
                      <td className="px-5 py-4 text-right align-top">
                        {task.state === "running" && (
                          <button
                            aria-label={`Cancel ${task.name ?? "task"}`}
                            className="btn btn-danger px-2 py-1 text-xs"
                            disabled={cancellingId !== null}
                            onClick={() => void cancel(task)}
                            type="button"
                          >
                            {cancellingId === task.id ? "cancelling…" : "cancel"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
