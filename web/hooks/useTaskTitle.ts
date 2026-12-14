import { useEffect } from "react";
import type { Task } from "./useTasks";

const BASE_TITLE = "seedr";

export function useTaskTitle(tasks: Task[]) {
  useEffect(() => {
    const running = tasks.find((task) => task.state === "running");
    if (!running) {
      document.title = BASE_TITLE;
      return;
    }
    const progress = Math.round(
      Math.min(100, Math.max(0, running.progress ?? 0)),
    );
    document.title = `${progress}% · ${BASE_TITLE}`;
  }, [tasks]);

  useEffect(
    () => () => {
      document.title = BASE_TITLE;
    },
    [],
  );
}
