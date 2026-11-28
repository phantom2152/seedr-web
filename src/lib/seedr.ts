import type {
  SeedrAddTaskResponse,
  SeedrErrorResponse,
  SeedrFolderContentsResponse,
  SeedrTasksResponse,
  SeedrUserResponse,
} from "../types";

const API_BASE = "https://api.seedr.cc/api/v0.1/p";
const REQUEST_TIMEOUT_MS = 10_000;

export class SeedrApiError extends Error {
  constructor(
    readonly status: number,
    readonly reason_phrase: string,
  ) {
    super(reason_phrase);
    this.name = "SeedrApiError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSeedrErrorResponse(value: unknown): value is SeedrErrorResponse {
  return (
    isRecord(value) &&
    (value.status_code === undefined ||
      typeof value.status_code === "number") &&
    (value.reason_phrase === undefined ||
      typeof value.reason_phrase === "string")
  );
}

async function request<T>(
  token: string,
  path: string,
  options: {
    method?: "GET" | "POST" | "PUT" | "DELETE";
    body?: unknown;
  } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        ...(options.body === undefined
          ? {}
          : { "Content-Type": "application/json" }),
      },
      ...(options.body === undefined
        ? {}
        : { body: JSON.stringify(options.body) }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error: unknown) {
    const reason =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
        ? "Request timed out"
        : "Network request failed";
    throw new SeedrApiError(0, reason);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    const reason =
      response.statusText || `Invalid JSON response (${response.status})`;
    throw new SeedrApiError(response.status, reason);
  }

  if (!response.ok) {
    const reason =
      isSeedrErrorResponse(payload) && typeof payload.reason_phrase === "string"
        ? payload.reason_phrase
        : response.statusText || `HTTP ${response.status}`;
    throw new SeedrApiError(response.status, reason);
  }

  return payload as T;
}

export function createSeedrClient(token: string) {
  return {
    getUser(): Promise<SeedrUserResponse> {
      return request<SeedrUserResponse>(token, "/user");
    },
    addMagnet(magnet: string): Promise<SeedrAddTaskResponse> {
      return request<SeedrAddTaskResponse>(token, "/tasks", {
        method: "POST",
        body: { torrent_magnet: magnet, folder_id: 0 },
      });
    },
    listTasks(): Promise<SeedrTasksResponse> {
      return request<SeedrTasksResponse>(token, "/tasks");
    },
    deleteTask(id: number): Promise<{ success: boolean }> {
      return request<{ success: boolean }>(
        token,
        `/tasks/${encodeURIComponent(String(id))}`,
        { method: "DELETE" },
      );
    },
    getRoot(): Promise<SeedrFolderContentsResponse> {
      return request<SeedrFolderContentsResponse>(token, "/fs/root/contents");
    },
    getFolder(id: number): Promise<SeedrFolderContentsResponse> {
      return request<SeedrFolderContentsResponse>(
        token,
        `/fs/folder/${encodeURIComponent(String(id))}/contents`,
      );
    },
    getFileUrl(id: number): Promise<{ url: string }> {
      return request<{ url: string }>(
        token,
        `/download/file/${encodeURIComponent(String(id))}/url`,
      );
    },
    createArchive(folderId: number): Promise<{ url: string }> {
      return request<{ success: boolean; uniq: string; url: string }>(
        token,
        `/download/archive/init/${crypto.randomUUID()}`,
        {
          method: "PUT",
          body: { archive_arr: [{ type: "folder", id: folderId }] },
        },
      );
    },
    deleteFile(id: number): Promise<{ success: boolean }> {
      return request<{ success: boolean }>(
        token,
        `/fs/file/${encodeURIComponent(String(id))}`,
        { method: "DELETE" },
      );
    },
    deleteFolder(id: number): Promise<{ success: boolean }> {
      return request<{ success: boolean }>(
        token,
        `/fs/folder/${encodeURIComponent(String(id))}`,
        { method: "DELETE" },
      );
    },
  };
}
