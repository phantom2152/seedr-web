import { useCallback, useRef } from "react";
import type { ConfirmDialogHandle } from "../components/ConfirmDialog";

export function useConfirm() {
  const dialogRef = useRef<ConfirmDialogHandle>(null);
  const confirm = useCallback(
    (message: string, confirmLabel?: string) =>
      dialogRef.current?.confirm(message, confirmLabel) ??
      Promise.resolve(false),
    [],
  );

  return { dialogRef, confirm };
}
