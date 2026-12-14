import { useState } from "react";
import { useConfirm } from "../hooks/useConfirm";
import { useTaskTitle } from "../hooks/useTaskTitle";
import { useTasks, type AddedTask } from "../hooks/useTasks";
import { useToasts } from "../hooks/useToasts";
import ConfirmDialog from "./ConfirmDialog";
import FolderBrowser from "./FolderBrowser";
import Header from "./Header";
import MagnetForm from "./MagnetForm";
import Tabs, { type Tab } from "./Tabs";
import TaskList from "./TaskList";
import ToastContainer from "./ToastContainer";

type DashboardProps = {
  onUnauthorized: () => void;
};

export default function Dashboard({ onUnauthorized }: DashboardProps) {
  const [tab, setTab] = useState<Tab>("files");
  const { toasts, notify, dismiss } = useToasts();
  const { dialogRef, confirm } = useConfirm();
  const taskState = useTasks(true, onUnauthorized);
  useTaskTitle(taskState.tasks);

  const activeTaskCount = taskState.tasks.filter(
    (task) => task.state !== "finished",
  ).length;

  function handleAdded(task: AddedTask) {
    taskState.onAdded(task);
    setTab("tasks");
  }

  return (
    <main className="min-h-screen bg-canvas px-4 py-6 text-fg sm:px-8 sm:py-8 lg:px-12">
      <Header notify={notify} onSignedOut={onUnauthorized} />

      <div className="mt-8">
        <MagnetForm
          notify={notify}
          onAdded={handleAdded}
          onUnauthorized={onUnauthorized}
        />
      </div>

      <Tabs
        activeTaskCount={activeTaskCount}
        onChange={setTab}
        tab={tab}
      />

      <div role="tabpanel">
        {tab === "tasks" ? (
          <TaskList
            confirm={confirm}
            loading={taskState.loading}
            notify={notify}
            onCancel={taskState.cancelTask}
            onRetry={taskState.retry}
            requestError={taskState.requestError}
            tasks={taskState.tasks}
            warning={taskState.warning}
          />
        ) : (
          <FolderBrowser
            confirm={confirm}
            notify={notify}
            onUnauthorized={onUnauthorized}
            refreshSignal={taskState.completionVersion}
          />
        )}
      </div>

      <ConfirmDialog ref={dialogRef} />
      <ToastContainer onDismiss={dismiss} toasts={toasts} />
    </main>
  );
}
