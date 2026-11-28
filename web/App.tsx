import { useCallback, useEffect, useState } from "react";
import Login from "./components/Login";
import FolderBrowser from "./components/FolderBrowser";
import MagnetForm from "./components/MagnetForm";
import TaskList from "./components/TaskList";
import { ApiError, api } from "./lib/api";
import { useTasks } from "./hooks/useTasks";

type AuthState = "loading" | "unauthenticated" | "authenticated" | "error";

export default function App() {
  const [authState, setAuthState] = useState<AuthState>("loading");
  const [error, setError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const handleUnauthorized = useCallback(
    () => setAuthState("unauthenticated"),
    [],
  );
  const taskState = useTasks(
    authState === "authenticated",
    handleUnauthorized,
  );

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
        setError(error instanceof Error ? error.message : "Logout failed");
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
        onAdded={taskState.onAdded}
        onUnauthorized={handleUnauthorized}
      />
      <TaskList
        loading={taskState.loading}
        onCancel={taskState.cancelTask}
        onRetry={taskState.retry}
        requestError={taskState.requestError}
        tasks={taskState.tasks}
        warning={taskState.warning}
      />
      <FolderBrowser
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
    </main>
  );
}
