export type Breadcrumb = {
  id: number;
  name: string;
};

export const HISTORY_PATH_KEY = "seedrFolderPath";

export function readHistoryPath(): Breadcrumb[] | null {
  if (typeof window === "undefined") {
    return null;
  }

  const state = window.history.state;
  if (typeof state !== "object" || state === null) {
    return null;
  }
  const value = (state as Record<string, unknown>)[HISTORY_PATH_KEY];
  if (!Array.isArray(value)) {
    return null;
  }

  const path: Breadcrumb[] = [];
  for (const entry of value) {
    if (typeof entry !== "object" || entry === null) {
      return null;
    }
    const candidate = entry as Record<string, unknown>;
    if (
      typeof candidate.id !== "number" ||
      !Number.isSafeInteger(candidate.id) ||
      candidate.id <= 0 ||
      typeof candidate.name !== "string"
    ) {
      return null;
    }
    path.push({ id: candidate.id, name: candidate.name });
  }

  if (path.length === 0) {
    return window.location.hash === "" ? path : null;
  }

  const hash = /^#folder=([1-9]\d*)$/.exec(window.location.hash);
  const current = path[path.length - 1]!;
  return hash && hash[1] === String(current.id) ? path : null;
}

export function folderUrl(path: Breadcrumb[]) {
  const base = `${window.location.pathname}${window.location.search}`;
  const current = path[path.length - 1];
  return current ? `${base}#folder=${current.id}` : base;
}

export function replaceHistoryWithRoot() {
  window.history.replaceState(
    { [HISTORY_PATH_KEY]: [] },
    "",
    folderUrl([]),
  );
}
