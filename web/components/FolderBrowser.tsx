import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatBytes } from "../lib/format";
import {
  HISTORY_PATH_KEY,
  folderUrl,
  readHistoryPath,
  replaceHistoryWithRoot,
  type Breadcrumb,
} from "../lib/folderHistory";
import { plural, sortEntries, type SortKey, type SortOrder } from "../lib/entrySort";
import { useFolders, type FolderItem } from "../hooks/useFolders";
import type { ConfirmDialogHandle } from "./ConfirmDialog";
import EntryActions from "./EntryActions";
import type { Notify } from "./ToastContainer";

type FolderBrowserProps = {
  onUnauthorized: () => void;
  refreshSignal: number;
  confirm: ConfirmDialogHandle["confirm"];
  notify: Notify;
};

export default function FolderBrowser({
  onUnauthorized,
  refreshSignal,
  confirm,
  notify,
}: FolderBrowserProps) {
  const [path, setPath] = useState<Breadcrumb[]>(
    () => readHistoryPath() ?? [],
  );
  const currentFolderId = path.length > 0 ? path[path.length - 1]!.id : null;
  const handleFolderNotFound = useCallback(() => {
    notify("Folder no longer exists.", "error");
    replaceHistoryWithRoot();
    setPath([]);
  }, [notify]);
  const folderState = useFolders(
    currentFolderId,
    onUnauthorized,
    handleFolderNotFound,
  );
  const lastRefreshSignal = useRef(refreshSignal);
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");

  useEffect(() => {
    if (!readHistoryPath()) {
      replaceHistoryWithRoot();
    }

    function restoreFromHistory() {
      const restoredPath = readHistoryPath();
      if (restoredPath) {
        setPath(restoredPath);
      } else {
        replaceHistoryWithRoot();
        setPath([]);
      }
    }

    window.addEventListener("popstate", restoreFromHistory);
    return () => window.removeEventListener("popstate", restoreFromHistory);
  }, []);

  useEffect(() => {
    if (lastRefreshSignal.current === refreshSignal) {
      return;
    }
    lastRefreshSignal.current = refreshSignal;
    folderState.clearAndReload();
  }, [refreshSignal, folderState.clearAndReload]);

  function openFolder(folder: FolderItem) {
    navigate([...path, { id: folder.id, name: folder.name }]);
  }

  function showRoot() {
    navigate([]);
  }

  function showBreadcrumb(index: number) {
    navigate(path.slice(0, index + 1));
  }

  function navigate(nextPath: Breadcrumb[]) {
    const nextFolderId = nextPath[nextPath.length - 1]?.id ?? null;
    if (nextFolderId === currentFolderId) {
      return;
    }
    window.history.pushState(
      { [HISTORY_PATH_KEY]: nextPath },
      "",
      folderUrl(nextPath),
    );
    setPath(nextPath);
  }

  function removeDeletedItem(
    type: "file" | "folder",
    id: number,
    size: number,
    parentFolderId: number | null,
    ancestorIds: number[],
  ) {
    folderState.removeItem(type, id, size, parentFolderId, ancestorIds);
  }

  const contents = folderState.listing;
  const loading = folderState.loading;
  const error = folderState.error;
  const isEmpty =
    contents !== null &&
    contents.folders.length === 0 &&
    contents.files.length === 0;

  const sortedFolders = useMemo(
    () => sortEntries(contents?.folders ?? [], sortKey, sortOrder),
    [contents, sortKey, sortOrder],
  );
  const sortedFiles = useMemo(
    () => sortEntries(contents?.files ?? [], sortKey, sortOrder),
    [contents, sortKey, sortOrder],
  );

  return (
    <section className="mt-6">
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm"
      >
        <span aria-hidden="true" className="text-accent">
          $
        </span>
        <span className="text-muted">cd</span>
        <button
          className={
            path.length === 0 ? "text-accent" : "text-muted hover:text-fg"
          }
          onClick={showRoot}
          type="button"
        >
          ~
        </button>
        {path.map((folder, index) => (
          <span className="flex min-w-0 items-center gap-2" key={`${folder.id}-${index}`}>
            <span className="text-dim">/</span>
            <button
              className={`break-words text-left ${
                index === path.length - 1
                  ? "text-accent"
                  : "text-muted hover:text-fg"
              }`}
              onClick={() => showBreadcrumb(index)}
              type="button"
            >
              {folder.name}
            </button>
          </span>
        ))}
      </nav>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-sm text-muted">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2">
            sort
            <select
              className="select"
              onChange={(event) => setSortKey(event.currentTarget.value as SortKey)}
              value={sortKey}
            >
              <option value="name">name</option>
              <option value="size">size</option>
            </select>
          </label>
          <label className="flex items-center gap-2">
            order
            <select
              className="select"
              onChange={(event) =>
                setSortOrder(event.currentTarget.value as SortOrder)
              }
              value={sortOrder}
            >
              <option value="asc">asc</option>
              <option value="desc">desc</option>
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {contents && (
            <span>
              {plural(contents.folders.length, "folder")} <span className="text-dim">·</span>{" "}
              {plural(contents.files.length, "file")}
            </span>
          )}
          {folderState.space && (
            <span>
              {formatBytes(folderState.space.used)} /{" "}
              {formatBytes(folderState.space.max)}
            </span>
          )}
          <button
            className="btn"
            disabled={loading}
            onClick={folderState.clearAndReload}
            type="button"
          >
            refresh
          </button>
        </div>
      </div>

      <div className="panel mt-4">
        {loading && (
          <p className="p-6 text-muted">
            loading<span className="cursor-blink text-accent">_</span>
          </p>
        )}
        {error && (
          <p className="p-6 text-bad" role="alert">
            {error}
          </p>
        )}
        {!loading && !error && isEmpty && (
          <p className="p-6 text-muted">empty folder.</p>
        )}
        {!loading && !error && contents && !isEmpty && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse text-left">
              <thead>
                <tr className="text-sm text-muted">
                  <th className="px-5 py-3 font-normal" scope="col">
                    name
                  </th>
                  <th className="w-40 px-5 py-3 font-normal" scope="col">
                    size
                  </th>
                  <th className="px-5 py-3" scope="col">
                    <span className="sr-only">actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedFolders.map((folder) => (
                  <tr
                    className="border-t border-line hover:bg-hover"
                    key={`folder-${folder.id}`}
                  >
                    <td className="px-5 py-3 align-top">
                      <div className="flex gap-3">
                        <span aria-hidden="true" className="text-accent">
                          &gt;
                        </span>
                        <button
                          className="min-w-0 break-words text-left hover:text-accent"
                          onClick={() => openFolder(folder)}
                          type="button"
                        >
                          {folder.name}/
                        </button>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 align-top text-muted">
                      {formatBytes(folder.size)}
                    </td>
                    <td className="px-5 py-3 align-top">
                      <EntryActions
                        ancestorIds={path.map((ancestor) => ancestor.id)}
                        confirm={confirm}
                        deleteEndpoint={`/api/files/folder/${folder.id}`}
                        id={folder.id}
                        linkEndpoint={`/api/files/folder/${folder.id}/link`}
                        linkMethod="POST"
                        name={folder.name}
                        notify={notify}
                        onDeleted={removeDeletedItem}
                        onNotFound={folderState.clearAndReload}
                        onUnauthorized={onUnauthorized}
                        parentFolderId={currentFolderId}
                        size={folder.size}
                        type="folder"
                      />
                    </td>
                  </tr>
                ))}
                {sortedFiles.map((file) => (
                  <tr
                    className="border-t border-line hover:bg-hover"
                    key={`file-${file.id}`}
                  >
                    <td className="px-5 py-3 align-top">
                      <div className="flex gap-3">
                        <span aria-hidden="true" className="text-dim">
                          ·
                        </span>
                        <span className="min-w-0 break-words">{file.name}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 align-top text-muted">
                      {formatBytes(file.size)}
                    </td>
                    <td className="px-5 py-3 align-top">
                      <EntryActions
                        ancestorIds={path.map((ancestor) => ancestor.id)}
                        confirm={confirm}
                        deleteEndpoint={`/api/files/file/${file.id}`}
                        id={file.id}
                        linkEndpoint={`/api/files/file/${file.id}/link`}
                        linkMethod="GET"
                        name={file.name}
                        notify={notify}
                        onDeleted={removeDeletedItem}
                        onNotFound={folderState.clearAndReload}
                        onUnauthorized={onUnauthorized}
                        parentFolderId={currentFolderId}
                        size={file.size}
                        type="file"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
