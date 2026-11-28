import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";

export type ConfirmDialogHandle = {
  confirm: (message: string, confirmLabel?: string) => Promise<boolean>;
};

type ConfirmRequest = {
  message: string;
  confirmLabel: string;
};

const ConfirmDialog = forwardRef<ConfirmDialogHandle, Record<string, never>>(
  function ConfirmDialog(_props, ref) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const resolverRef = useRef<((confirmed: boolean) => void) | null>(null);
    const [request, setRequest] = useState<ConfirmRequest | null>(null);

    useImperativeHandle(
      ref,
      () => ({
        confirm(message, confirmLabel = "Confirm") {
          if (resolverRef.current) {
            return Promise.resolve(false);
          }
          return new Promise<boolean>((resolve) => {
            resolverRef.current = resolve;
            setRequest({ message, confirmLabel });
          });
        },
      }),
      [],
    );

    const settle = useCallback((confirmed: boolean) => {
      const resolve = resolverRef.current;
      resolverRef.current = null;
      setRequest(null);
      resolve?.(confirmed);
    }, []);

    useEffect(() => {
      if (request && dialogRef.current && !dialogRef.current.open) {
        dialogRef.current.returnValue = "";
        dialogRef.current.showModal();
      }
    }, [request]);

    useEffect(() => {
      function cancelOnNavigation() {
        if (!resolverRef.current) {
          return;
        }
        if (dialogRef.current?.open) {
          dialogRef.current.close("cancel");
        } else {
          settle(false);
        }
      }

      window.addEventListener("popstate", cancelOnNavigation);
      return () => window.removeEventListener("popstate", cancelOnNavigation);
    }, [settle]);

    useEffect(
      () => () => {
        resolverRef.current?.(false);
        resolverRef.current = null;
      },
      [],
    );

    return (
      <dialog
        className="confirm-dialog m-auto w-[calc(100%-2rem)] max-w-md border border-neutral-600 bg-neutral-950 p-0 font-mono text-neutral-100"
        onClose={(event) =>
          settle(event.currentTarget.returnValue === "confirm")
        }
        ref={dialogRef}
      >
        {request && (
          <form method="dialog" className="p-5">
            <p className="break-words text-sm leading-6">{request.message}</p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                autoFocus
                className="border border-neutral-600 px-3 py-2 hover:bg-neutral-800"
                value="cancel"
              >
                Cancel
              </button>
              <button
                className="border border-neutral-400 px-3 py-2 hover:bg-neutral-800"
                value="confirm"
              >
                {request.confirmLabel}
              </button>
            </div>
          </form>
        )}
      </dialog>
    );
  },
);

export default ConfirmDialog;
