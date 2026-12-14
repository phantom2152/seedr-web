import { useCallback, useEffect, useRef, useState } from "react";
import Login from "./components/Login";
import ConfirmDialog, {
  type ConfirmDialogHandle,
} from "./components/ConfirmDialog";
import FolderBrowser from "./components/FolderBrowser";
import MagnetForm from "./components/MagnetForm";
import TaskList from "./components/TaskList";
import ToastContainer, {
  type ToastItem,
  type ToastKind,
} from "./components/ToastContainer";
import { ApiError, api } from "./lib/api";
import { useTasks, type AddedTask } from "./hooks/useTasks";

type AuthState = "loading" | "unauthenticated" | "authenticated" | "error";

export default function App() {
  const [authState, setAuthState] = useState<AuthState>("loading");
  const [error, setError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const [tab, setTab] = useState<"files" | "tasks">("files");
  const [authAttempt, setAuthAttempt] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextToastId = useRef(0);
  const toastTimers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const confirmDialogRef = useRef<ConfirmDialogHandle>(null);
  const handleUnauthorized = useCallback(
    () => setAuthState("unauthenticated"),
    [],
  );
  const notify = useCallback((message: string, kind: ToastKind = "success") => {
    const id = ++nextToastId.current;
    setToasts((current) => [...current, { id, message, kind }]);
    if (kind === "success") {
      const timer = setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
        toastTimers.current.delete(id);
      }, 3000);
      toastTimers.current.set(id, timer);
    }
  }, []);
  const dismissToast = useCallback((id: number) => {
    const timer = toastTimers.current.get(id);
    if (timer !== undefined) {
      clearTimeout(timer);
      toastTimers.current.delete(id);
    }
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);
  const confirmAction = useCallback(
    (message: string, confirmLabel?: string) =>
      confirmDialogRef.current?.confirm(message, confirmLabel) ??
      Promise.resolve(false),
    [],
  );
  const taskState = useTasks(
    authState === "authenticated",
    handleUnauthorized,
  );

  useEffect(() => {
    const firstRunningTask =
      authState === "authenticated"
        ? taskState.tasks.find((task) => task.state === "running")
        : undefined;
    const progress = firstRunningTask?.progress ?? 0;
    document.title = firstRunningTask
      ? `${Math.round(Math.min(100, Math.max(0, progress)))}% · seedr`
      : "seedr";
  }, [authState, taskState.tasks]);

  useEffect(() => {
    if (authState === "unauthenticated") {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
    }
  }, [authState]);

  useEffect(() => {
    let active = true;
    api<{ ok: true }>("/api/auth/me")
      .then(() => {
        if (active) {
          setAuthState("authenticated");
        }
      })
      .catch((error: unknown) => {
        if (!active) {
          return;
        }

        if (error instanceof ApiError && error.status === 401) {
          setAuthState("unauthenticated");
          return;
        }

        setError(error instanceof Error ? error.message : "Request failed");
        setAuthState("error");
      });

    return () => {
      active = false;
    };
  }, [authAttempt]);

  useEffect(
    () => () => {
      for (const timer of toastTimers.current.values()) {
        clearTimeout(timer);
      }
      toastTimers.current.clear();
    },
    [],
  );

  useEffect(() => {
    if (authState !== "unauthenticated") {
      return;
    }
    for (const timer of toastTimers.current.values()) {
      clearTimeout(timer);
    }
    toastTimers.current.clear();
    setToasts([]);
  }, [authState]);

  function retryAuth() {
    setError("");
    setAuthState("loading");
    setAuthAttempt((attempt) => attempt + 1);
  }

  function handleAdded(task: AddedTask) {
    taskState.onAdded(task);
    setTab("tasks");
  }

  async function logout() {
    setError("");
    setLoggingOut(true);
    try {
      await api<{ ok: true }>("/api/auth/logout", { method: "POST" });
      setAuthState("unauthenticated");
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        setAuthState("unauthenticated");
      } else {
        notify(error instanceof Error ? error.message : "Logout failed", "error");
      }
    } finally {
      setLoggingOut(false);
    }
  }

  if (authState === "loading") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas p-6 text-muted">
        <p>
          loading<span className="cursor-blink text-accent">_</span>
        </p>
      </main>
    );
  }

  if (authState === "unauthenticated") {
    return <Login onLogin={() => setAuthState("authenticated")} />;
  }

  if (authState === "error") {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas p-6">
        <p className="text-bad" role="alert">
          {error}
        </p>
        <button className="btn" onClick={retryAuth} type="button">
          retry
        </button>
      </main>
    );
  }

  const activeTaskCount = taskState.tasks.filter(
    (task) => task.state !== "finished",
  ).length;

  return (
    <main className="min-h-screen bg-canvas px-4 py-6 text-fg sm:px-8 sm:py-8 lg:px-12">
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
            onClick={logout}
            type="button"
          >
            {loggingOut ? "signing out…" : "logout"}
          </button>
        </div>
      </header>

      <div className="mt-8">
        <MagnetForm
          notify={notify}
          onAdded={handleAdded}
          onUnauthorized={handleUnauthorized}
        />
      </div>

      <div
        aria-label="Sections"
        className="mt-8 flex gap-1 border-b border-line"
        role="tablist"
      >
        <button
          aria-selected={tab === "files"}
          className="tab"
          onClick={() => setTab("files")}
          role="tab"
          type="button"
        >
          files
        </button>
        <button
          aria-selected={tab === "tasks"}
          className="tab"
          onClick={() => setTab("tasks")}
          role="tab"
          type="button"
        >
          tasks
          {activeTaskCount > 0 && (
            <span className="ml-2 text-xs text-accent">{activeTaskCount}</span>
          )}
        </button>
      </div>

      <div hidden={tab !== "tasks"} role="tabpanel">
        <TaskList
          confirm={confirmAction}
          loading={taskState.loading}
          notify={notify}
          onCancel={taskState.cancelTask}
          onRetry={taskState.retry}
          requestError={taskState.requestError}
          tasks={taskState.tasks}
          warning={taskState.warning}
        />
      </div>
      <div hidden={tab !== "files"} role="tabpanel">
        <FolderBrowser
          confirm={confirmAction}
          notify={notify}
          onUnauthorized={handleUnauthorized}
          refreshSignal={taskState.completionVersion}
        />
      </div>

      <ConfirmDialog ref={confirmDialogRef} />
      <ToastContainer onDismiss={dismissToast} toasts={toasts} />
    </main>
  );
}
