import { useEffect, useState } from "react";
import { ApiError, api } from "../lib/api";
import type { ConfirmDialogHandle } from "./ConfirmDialog";
import type { Notify } from "./ToastContainer";

type EntryActionsProps = {
  name: string;
  type: "file" | "folder";
  id: number;
  size: number;
  parentFolderId: number | null;
  ancestorIds: number[];
  linkEndpoint: string;
  linkMethod: "GET" | "POST";
  deleteEndpoint: string;
  onUnauthorized: () => void;
  onDeleted: (
    type: "file" | "folder",
    id: number,
    size: number,
    parentFolderId: number | null,
    ancestorIds: number[],
  ) => void;
  onNotFound: () => void;
  confirm: ConfirmDialogHandle["confirm"];
  notify: Notify;
};

export default function EntryActions({
  name,
  type,
  id,
  size,
  parentFolderId,
  ancestorIds,
  linkEndpoint,
  linkMethod,
  deleteEndpoint,
  onUnauthorized,
  onDeleted,
  onNotFound,
  confirm,
  notify,
}: EntryActionsProps) {
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [manualUrl, setManualUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copyLink() {
    setWorking(true);
    setMessage("");
    setManualUrl("");
    setCopied(false);

    let resolveClipboard: ((blob: Blob) => void) | undefined;
    let rejectClipboard: ((reason: unknown) => void) | undefined;
    let clipboardWriteSucceeded = false;
    let clipboardWrite: Promise<void> | undefined;

    if (navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
      try {
        const clipboardData = new Promise<Blob>((resolve, reject) => {
          resolveClipboard = resolve;
          rejectClipboard = reject;
        });
        void clipboardData.catch(() => {});
        clipboardWrite = navigator.clipboard
          .write([new ClipboardItem({ "text/plain": clipboardData })])
          .then(() => {
            clipboardWriteSucceeded = true;
          });
        void clipboardWrite.catch(() => {});
      } catch {
        clipboardWrite = undefined;
      }
    }

    try {
      const { url } = await api<{ url: string }>(linkEndpoint, {
        method: linkMethod,
      });
      resolveClipboard?.(new Blob([url], { type: "text/plain" }));

      if (clipboardWrite) {
        try {
          await clipboardWrite;
        } catch {
          // Use writeText as a fallback if promise-based clipboard writing fails.
        }
      }
      if (clipboardWriteSucceeded) {
        setCopied(true);
        notify("Link copied.");
        return;
      }

      try {
        if (!navigator.clipboard?.writeText) {
          throw new Error("Clipboard access is unavailable");
        }
        await navigator.clipboard.writeText(url);
        setCopied(true);
        notify("Link copied.");
      } catch {
        setManualUrl(url);
        setMessage("Clipboard unavailable. Copy the link from the field below.");
      }
    } catch (cause: unknown) {
      rejectClipboard?.(cause);
      if (cause instanceof ApiError && cause.status === 401) {
        onUnauthorized();
        return;
      }
      if (cause instanceof ApiError && cause.status === 404) {
        onNotFound();
        notify(`${type === "folder" ? "Folder" : "File"} no longer exists.`, "error");
        return;
      }
      notify(
        cause instanceof Error ? cause.message : "Unable to create link",
        "error",
      );
    } finally {
      setWorking(false);
    }
  }

  async function deleteEntry() {
    const parentFolderAtClick = parentFolderId;
    const ancestorsAtClick = [...ancestorIds];
    const confirmation =
      type === "folder"
        ? `Delete "${name}" and everything inside it?`
        : `Delete "${name}"?`;
    if (!(await confirm(confirmation, `Delete ${type}`))) {
      return;
    }

    setWorking(true);
    setMessage("");
    setManualUrl("");
    setCopied(false);
    try {
      await api<{ ok: true }>(deleteEndpoint, { method: "DELETE" });
      onDeleted(type, id, size, parentFolderAtClick, ancestorsAtClick);
      notify(`Deleted "${name}".`);
    } catch (cause: unknown) {
      if (cause instanceof ApiError && cause.status === 401) {
        onUnauthorized();
        return;
      }
      if (cause instanceof ApiError && cause.status === 404) {
        onNotFound();
        notify(`${type === "folder" ? "Folder" : "File"} no longer exists.`, "error");
        return;
      }
      notify(
        cause instanceof Error ? cause.message : "Unable to delete",
        "error",
      );
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
      <button
        className="btn px-2 py-1 text-xs"
        disabled={working}
        onClick={() => void copyLink()}
        type="button"
      >
        {working
          ? "working…"
          : copied
            ? "copied"
            : type === "folder"
              ? "copy zip"
              : "copy link"}
      </button>
      <button
        aria-label={`Delete ${name}`}
        className="btn btn-danger px-2 py-1 text-xs"
        disabled={working}
        onClick={() => void deleteEntry()}
        type="button"
      >
        delete
      </button>
      {message && (
        <p className="w-full break-words text-right text-xs text-bad" role="alert">
          {message}
        </p>
      )}
      {manualUrl && (
        <label className="w-full text-right text-xs text-muted">
          copy link
          <input
            className="field mt-1 w-full px-2 py-1 text-fg outline-none"
            onFocus={(event) => event.currentTarget.select()}
            readOnly
            value={manualUrl}
          />
        </label>
      )}
    </div>
  );
}
