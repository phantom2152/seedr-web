import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api } from "../lib/api";

export type Task = {
  id: number;
  name: string | null;
  state: string | null;
  progress: number | null;
  size: number | null;
  error: string | null;
  folderId: number | null;
  hash: string | null;
};

export type AddedTask = {
  id: number;
  hash: string;
  title: string;
};

type TasksResponse = {
  tasks: Task[];
};

type PendingAddedTask = AddedTask & {
  polls: number;
};

const POLL_INTERVAL_MS = 5000;
const MAX_POLL_FAILURES = 3;
const MAX_APPEARANCE_POLLS = 6;

export function useTasks(enabled: boolean, onUnauthorized: () => void) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(false);
  const [warning, setWarning] = useState("");
  const [requestError, setRequestError] = useState("");
  const [completionVersion, setCompletionVersion] = useState(0);
  const pendingAddedRef = useRef<PendingAddedTask[]>([]);
  const runningIdsRef = useRef(new Set<number>());
  const cancelledIdsRef = useRef(new Set<number>());
  const cancellingIdsRef = useRef(new Set<number>());
  const vanishedWhileCancellingRef = useRef(new Set<number>());
  const tasksRef = useRef<Task[]>([]);
  const reloadRef = useRef<() => void>(() => {});
  const unauthorizedRef = useRef(onUnauthorized);
  unauthorizedRef.current = onUnauthorized;

  useEffect(() => {
    if (!enabled) {
      setTasks([]);
      setLoading(false);
      setWarning("");
      setRequestError("");
      tasksRef.current = [];
      pendingAddedRef.current = [];
      runningIdsRef.current.clear();
      cancelledIdsRef.current.clear();
      cancellingIdsRef.current.clear();
      vanishedWhileCancellingRef.current.clear();
      return;
    }

    let active = true;
    let inFlight = false;
    let immediateQueued = false;
    let authRejected = false;
    let consecutiveFailures = 0;
    let taskStates = new Map<number, string | null>();
    let hasLoadedTasks = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function shouldPoll() {
      return (
        pendingAddedRef.current.length > 0 ||
        tasksRef.current.some((task) => task.state === "running")
      );
    }

    function scheduleNext() {
      if (
        !active ||
        authRejected ||
        consecutiveFailures >= MAX_POLL_FAILURES ||
        (!shouldPoll() && consecutiveFailures === 0)
      ) {
        return;
      }

      timer = setTimeout(() => {
        void loadTasks(true);
      }, POLL_INTERVAL_MS);
    }

    async function loadTasks(isPoll: boolean) {
      if (!active || authRejected) {
        return;
      }
      if (inFlight) {
        if (!isPoll) {
          immediateQueued = true;
        }
        return;
      }

      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
      inFlight = true;
      if (!isPoll) {
        setLoading(true);
      }

      try {
        const response = await api<TasksResponse>("/api/tasks");
        if (!active) {
          return;
        }
        if (!Array.isArray(response.tasks)) {
          throw new Error("Invalid task list response");
        }

        consecutiveFailures = 0;
        setRequestError("");
        const nextTasks = response.tasks;
        const nextIds = new Set(nextTasks.map((task) => task.id));
        let completedTask = false;

        for (const id of runningIdsRef.current) {
          if (!nextIds.has(id) && !cancelledIdsRef.current.has(id)) {
            if (cancellingIdsRef.current.has(id)) {
              vanishedWhileCancellingRef.current.add(id);
            } else {
              setWarning("A running task disappeared before it finished.");
            }
          }
        }

        if (hasLoadedTasks) {
          for (const task of nextTasks) {
            if (
              task.state === "finished" &&
              taskStates.get(task.id) === "running"
            ) {
              completedTask = true;
            }
          }
        }

        const pending: PendingAddedTask[] = [];
        for (const added of pendingAddedRef.current) {
          const hash = added.hash.toLowerCase();
          const foundTask =
            (hash.length > 0 &&
              nextTasks.find((task) => task.hash?.toLowerCase() === hash)) ||
            nextTasks.find((task) => task.id === added.id);
          if (foundTask) {
            if (foundTask.state === "finished") {
              completedTask = true;
            }
            continue;
          }

          if (isPoll) {
            added.polls += 1;
          }
          if (added.polls >= MAX_APPEARANCE_POLLS) {
            setWarning(`"${added.title}" disappeared before appearing in the task list.`);
          } else {
            pending.push(added);
          }
        }
        pendingAddedRef.current = pending;
        runningIdsRef.current = new Set(
          nextTasks
            .filter((task) => task.state === "running")
            .map((task) => task.id),
        );
        taskStates = new Map(
          nextTasks.map((task) => [task.id, task.state]),
        );
        hasLoadedTasks = true;
        tasksRef.current = nextTasks;
        setTasks(nextTasks);
        if (completedTask) {
          setCompletionVersion((version) => version + 1);
        }
      } catch (error: unknown) {
        if (!active) {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          authRejected = true;
          unauthorizedRef.current();
          return;
        }

        consecutiveFailures += 1;
        if (consecutiveFailures >= MAX_POLL_FAILURES) {
          setRequestError(
            error instanceof Error ? error.message : "Unable to load tasks",
          );
        }
      } finally {
        if (!active) {
          return;
        }
        inFlight = false;
        setLoading(false);

        if (immediateQueued && !authRejected) {
          immediateQueued = false;
          void loadTasks(false);
        } else {
          scheduleNext();
        }
      }
    }

    reloadRef.current = () => {
      consecutiveFailures = 0;
      setRequestError("");
      void loadTasks(false);
    };

    void loadTasks(false);

    return () => {
      active = false;
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      reloadRef.current = () => {};
      pendingAddedRef.current = [];
      runningIdsRef.current.clear();
      cancelledIdsRef.current.clear();
      cancellingIdsRef.current.clear();
      vanishedWhileCancellingRef.current.clear();
    };
  }, [enabled]);

  const onAdded = useCallback((added: AddedTask) => {
    pendingAddedRef.current.push({ ...added, polls: 0 });
    setWarning("");
    reloadRef.current();
  }, []);

  const cancelTask = useCallback(async (id: number) => {
    cancellingIdsRef.current.add(id);
    try {
      await api<{ ok: true }>(`/api/tasks/${id}`, { method: "DELETE" });
      cancelledIdsRef.current.add(id);
      tasksRef.current = tasksRef.current.filter((task) => task.id !== id);
      runningIdsRef.current.delete(id);
      vanishedWhileCancellingRef.current.delete(id);
      setTasks(tasksRef.current);
      reloadRef.current();
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 404) {
        cancelledIdsRef.current.add(id);
        tasksRef.current = tasksRef.current.filter((task) => task.id !== id);
        runningIdsRef.current.delete(id);
        vanishedWhileCancellingRef.current.delete(id);
        setTasks(tasksRef.current);
      }
      if (vanishedWhileCancellingRef.current.has(id)) {
        setWarning("A running task disappeared before it finished.");
        vanishedWhileCancellingRef.current.delete(id);
      }
      if (error instanceof ApiError && error.status === 401) {
        unauthorizedRef.current();
      }
      throw error;
    } finally {
      cancellingIdsRef.current.delete(id);
    }
  }, []);

  return {
    tasks,
    loading,
    warning,
    requestError,
    completionVersion,
    onAdded,
    cancelTask,
    retry: () => reloadRef.current(),
  };
}
