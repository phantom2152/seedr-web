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
import { useTasks } from "./hooks/useTasks";

type AuthState = "loading" | "unauthenticated" | "authenticated" | "error";

export default function App() {
  const [authState, setAuthState] = useState<AuthState>("loading");
  const [error, setError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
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
  }, []);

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
      <main className="flex min-h-screen items-center justify-center bg-neutral-950 p-6 font-mono text-neutral-100">
        <p>Loading...</p>
      </main>
    );
  }

  if (authState === "unauthenticated") {
    return <Login onLogin={() => setAuthState("authenticated")} />;
  }

  if (authState === "error") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-neutral-950 p-6 font-mono text-neutral-100">
        <p className="text-red-400" role="alert">
          {error}
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-neutral-950 p-6 font-mono text-neutral-100">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between border-b border-neutral-700 pb-4">
        <h1 className="text-2xl font-bold">seedr</h1>
        <button
          className="border border-neutral-500 px-3 py-2 hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={loggingOut}
          onClick={logout}
          type="button"
        >
          {loggingOut ? "Signing out..." : "Logout"}
        </button>
      </header>
      <MagnetForm
        notify={notify}
        onAdded={taskState.onAdded}
        onUnauthorized={handleUnauthorized}
      />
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
      <FolderBrowser
        confirm={confirmAction}
        notify={notify}
        onUnauthorized={handleUnauthorized}
        refreshSignal={taskState.completionVersion}
      />
      {error && (
        <p
          className="mx-auto mt-6 w-full max-w-3xl text-sm text-red-400"
          role="alert"
        >
          {error}
        </p>
      )}
      <ConfirmDialog ref={confirmDialogRef} />
      <ToastContainer onDismiss={dismissToast} toasts={toasts} />
    </main>
  );
}
