import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api } from "../lib/api";
import { formatBytes } from "../lib/format";
import { useFolders, type FolderItem } from "../hooks/useFolders";
import type { ConfirmDialogHandle } from "./ConfirmDialog";
import type { Notify } from "./ToastContainer";

type Breadcrumb = {
  id: number;
  name: string;
};

type FolderBrowserProps = {
  onUnauthorized: () => void;
  refreshSignal: number;
  confirm: ConfirmDialogHandle["confirm"];
  notify: Notify;
};

type EntryActionsProps = {
  name: string;
  type: "file" | "folder";
  id: number;
  size: number;
  linkEndpoint: string;
  linkMethod: "GET" | "POST";
  deleteEndpoint: string;
  onUnauthorized: () => void;
  onDeleted: (type: "file" | "folder", id: number, size: number) => void;
  onNotFound: () => void;
  confirm: ConfirmDialogHandle["confirm"];
  notify: Notify;
};

function EntryActions({
  name,
  type,
  id,
  size,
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
      onDeleted(type, id, size);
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
    <div className="flex min-w-0 flex-wrap items-center gap-2 sm:justify-end">
      <button
        className="border border-neutral-600 px-2 py-1 text-xs hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
        disabled={working}
        onClick={() => void copyLink()}
        type="button"
      >
        {working
          ? "Working..."
          : copied
            ? "copied"
            : type === "folder"
              ? "zip"
              : "link"}
      </button>
      <button
        className="border border-neutral-800 px-2 py-1 text-xs text-red-300 hover:bg-neutral-900 disabled:cursor-not-allowed disabled:opacity-50"
        disabled={working}
        onClick={() => void deleteEntry()}
        type="button"
      >
        delete
      </button>
      {message && (
        <p className="w-full break-words text-xs text-red-300" role="alert">
          {message}
        </p>
      )}
      {manualUrl && (
        <label className="w-full text-xs text-neutral-400">
          Copy link
          <input
            className="mt-1 w-full border border-neutral-700 bg-neutral-900 px-2 py-1 text-neutral-200"
            onFocus={(event) => event.currentTarget.select()}
            readOnly
            value={manualUrl}
          />
        </label>
      )}
    </div>
  );
}

export default function FolderBrowser({
  onUnauthorized,
  refreshSignal,
  confirm,
  notify,
}: FolderBrowserProps) {
  const [path, setPath] = useState<Breadcrumb[]>([]);
  const currentFolderId = path.length > 0 ? path[path.length - 1]!.id : null;
  const handleFolderNotFound = useCallback(() => {
    notify("Folder no longer exists.", "error");
    setPath([]);
  }, [notify]);
  const folderState = useFolders(
    currentFolderId,
    onUnauthorized,
    handleFolderNotFound,
  );
  const lastRefreshSignal = useRef(refreshSignal);

  useEffect(() => {
    if (lastRefreshSignal.current === refreshSignal) {
      return;
    }
    lastRefreshSignal.current = refreshSignal;
    folderState.clearAndReload();
  }, [refreshSignal, folderState.clearAndReload]);

  function openFolder(folder: FolderItem) {
    setPath((current) => [...current, { id: folder.id, name: folder.name }]);
  }

  function showRoot() {
    setPath([]);
  }

  function showBreadcrumb(index: number) {
    setPath((current) => current.slice(0, index + 1));
  }

  function removeDeletedItem(
    type: "file" | "folder",
    id: number,
    size: number,
  ) {
    folderState.removeItem(
      type,
      id,
      size,
      path.map((folder) => folder.id),
    );
  }

  const contents = folderState.listing;
  const loading = folderState.loading;
  const error = folderState.error;
  const isEmpty =
    contents !== null &&
    contents.folders.length === 0 &&
    contents.files.length === 0;

  return (
    <section className="mx-auto mt-10 w-full max-w-3xl">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-700 pb-3">
        <h2 className="text-lg font-bold">Files</h2>
        <button
          className="border border-neutral-600 px-3 py-1 text-sm hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={loading}
          onClick={folderState.clearAndReload}
          type="button"
        >
          refresh
        </button>
      </header>

      <nav aria-label="Breadcrumb" className="my-4 flex flex-wrap gap-2 text-sm">
        <button
          className="text-neutral-300 underline underline-offset-4 hover:text-white"
          onClick={showRoot}
          type="button"
        >
          root
        </button>
        {path.map((folder, index) => (
          <span className="flex min-w-0 gap-2" key={`${folder.id}-${index}`}>
            <span className="text-neutral-600">/</span>
            <button
              className="max-w-full break-words text-neutral-300 underline underline-offset-4 hover:text-white"
              onClick={() => showBreadcrumb(index)}
              type="button"
            >
              {folder.name}
            </button>
          </span>
        ))}
      </nav>

      {folderState.space && (
        <p className="mb-4 text-sm text-neutral-400">
          Space: {formatBytes(folderState.space.used)} /{" "}
          {formatBytes(folderState.space.max)}
        </p>
      )}
      {loading && (
        <p className="py-4 text-sm text-neutral-500">Loading folder...</p>
      )}
      {error && (
        <p className="border border-red-900 p-3 text-sm text-red-400" role="alert">
          {error}
        </p>
      )}
      {!loading && !error && isEmpty && (
        <p className="border border-neutral-800 p-4 text-sm text-neutral-500">
          Empty folder.
        </p>
      )}
      {!loading && !error && contents && !isEmpty && (
        <ul className="divide-y divide-neutral-800 border-y border-neutral-800">
          {contents.folders.map((folder) => (
            <li
              className="flex min-w-0 flex-col gap-3 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
              key={`folder-${folder.id}`}
            >
              <button
                className="min-w-0 break-words text-left text-neutral-100 underline decoration-neutral-700 underline-offset-4 hover:text-white sm:flex-1"
                onClick={() => openFolder(folder)}
                type="button"
              >
                {folder.name}
              </button>
              <div className="flex min-w-0 flex-wrap items-center gap-3 sm:justify-end">
                <span className="shrink-0 text-sm text-neutral-400">
                  {formatBytes(folder.size)}
                </span>
                <EntryActions
                  deleteEndpoint={`/api/files/folder/${folder.id}`}
                  id={folder.id}
                  linkEndpoint={`/api/files/folder/${folder.id}/link`}
                  linkMethod="POST"
                  name={folder.name}
                  onDeleted={removeDeletedItem}
                  onNotFound={folderState.clearAndReload}
                  onUnauthorized={onUnauthorized}
                  confirm={confirm}
                  notify={notify}
                  size={folder.size}
                  type="folder"
                />
              </div>
            </li>
          ))}
          {contents.files.map((file) => (
            <li
              className="flex min-w-0 flex-col gap-3 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
              key={`file-${file.id}`}
            >
              <span className="min-w-0 break-words text-neutral-300 sm:flex-1">
                {file.name}
              </span>
              <div className="flex min-w-0 flex-wrap items-center gap-3 sm:justify-end">
                <span className="shrink-0 text-sm text-neutral-400">
                  {formatBytes(file.size)}
                </span>
                <EntryActions
                  deleteEndpoint={`/api/files/file/${file.id}`}
                  id={file.id}
                  linkEndpoint={`/api/files/file/${file.id}/link`}
                  linkMethod="GET"
                  name={file.name}
                  onDeleted={removeDeletedItem}
                  onNotFound={folderState.clearAndReload}
                  onUnauthorized={onUnauthorized}
                  confirm={confirm}
                  notify={notify}
                  size={file.size}
                  type="file"
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
