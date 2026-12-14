import { useEffect, useRef } from "react";

export type ToastKind = "success" | "error";
export type Notify = (message: string, kind?: ToastKind) => void;

export type ToastItem = {
  id: number;
  message: string;
  kind: ToastKind;
};

type ToastContainerProps = {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
};

export default function ToastContainer({
  toasts,
  onDismiss,
}: ToastContainerProps) {
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const popover = popoverRef.current;
    if (!popover) {
      return;
    }

    if (toasts.length > 0 && !popover.matches(":popover-open")) {
      popover.showPopover();
    } else if (toasts.length === 0 && popover.matches(":popover-open")) {
      popover.hidePopover();
    }
  }, [toasts]);

  return (
    <div
      aria-atomic="false"
      aria-live="polite"
      className="fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none border-0 bg-transparent p-3 text-fg"
      popover="manual"
      ref={popoverRef}
    >
      <ul className="ml-auto flex w-full max-w-md flex-col gap-2">
        {toasts.map((toast) => (
          <li
            className={`flex items-start justify-between gap-4 rounded-lg border bg-panel p-3 text-sm ${
              toast.kind === "error" ? "border-bad/50 text-bad" : "border-line-strong text-fg"
            }`}
            key={toast.id}
          >
            <span className="min-w-0 break-words">{toast.message}</span>
            <button
              aria-label="Dismiss notification"
              className="btn shrink-0 px-2 py-1 text-xs"
              onClick={() => onDismiss(toast.id)}
              type="button"
            >
              dismiss
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
