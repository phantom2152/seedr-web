import { useEffect, useRef, useState } from "react";
import { ApiError, api } from "../lib/api";
import { formatBytes } from "../lib/format";

type FolderItem = {
  id: number;
  name: string;
  size: number;
};

type FileItem = {
  id: number;
  name: string;
  size: number;
};

type FolderContents = {
  id: number;
  folders: FolderItem[];
  files: FileItem[];
  space: {
    used: number;
    max: number;
  };
};

type Breadcrumb = {
  id: number;
  name: string;
};

type FolderBrowserProps = {
  onUnauthorized: () => void;
  refreshSignal: number;
};

export default function FolderBrowser({
  onUnauthorized,
  refreshSignal,
}: FolderBrowserProps) {
  const [path, setPath] = useState<Breadcrumb[]>([]);
  const [contents, setContents] = useState<FolderContents | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);
  const requestVersion = useRef(0);

  useEffect(() => {
    const requestId = ++requestVersion.current;
    let active = true;
    setLoading(true);
    setError("");

    const endpoint =
      path.length === 0
        ? "/api/files/root"
        : `/api/files/folder/${path[path.length - 1]!.id}`;

    api<FolderContents>(endpoint)
      .then((result) => {
        if (!active || requestId !== requestVersion.current) {
          return;
        }
        setContents(result);
      })
      .catch((cause: unknown) => {
        if (!active || requestId !== requestVersion.current) {
          return;
        }
        if (cause instanceof ApiError && cause.status === 401) {
          onUnauthorized();
          return;
        }
        if (cause instanceof ApiError && cause.status === 404 && path.length > 0) {
          setPath([]);
          return;
        }
        setError(cause instanceof Error ? cause.message : "Unable to load folder");
      })
      .finally(() => {
        if (active && requestId === requestVersion.current) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [path, refreshSignal, refreshVersion, onUnauthorized]);

  function openFolder(folder: FolderItem) {
    setPath((current) => [...current, { id: folder.id, name: folder.name }]);
  }

  function showRoot() {
    setPath([]);
  }

  function showBreadcrumb(index: number) {
    setPath((current) => current.slice(0, index + 1));
  }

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
          onClick={() => setRefreshVersion((version) => version + 1)}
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

      {contents && (
        <p className="mb-4 text-sm text-neutral-400">
          Space: {formatBytes(contents.space.used)} / {formatBytes(contents.space.max)}
        </p>
      )}
      {loading && <p className="py-4 text-sm text-neutral-500">Loading folder...</p>}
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
            <li className="flex items-start justify-between gap-4 py-3" key={`folder-${folder.id}`}>
              <button
                className="min-w-0 break-words text-left text-neutral-100 underline decoration-neutral-700 underline-offset-4 hover:text-white"
                onClick={() => openFolder(folder)}
                type="button"
              >
                {folder.name}
              </button>
              <span className="shrink-0 text-sm text-neutral-400">
                {formatBytes(folder.size)}
              </span>
            </li>
          ))}
          {contents.files.map((file) => (
            <li className="flex items-start justify-between gap-4 py-3" key={`file-${file.id}`}>
              <span className="min-w-0 break-words text-neutral-300">{file.name}</span>
              <span className="shrink-0 text-sm text-neutral-400">
                {formatBytes(file.size)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
