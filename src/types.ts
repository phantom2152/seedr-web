export type Env = {
  Bindings: {
    APP_PASSWORD: string;
    SESSION_SECRET: string;
    SEEDR_TOKEN: string;
  };
};

export type SeedrUserResponse = {
  account: {
    features: {
      active_torrents: number;
      max_torrents: number;
    };
  };
};

export type SeedrAddTaskResponse = {
  success: boolean;
  user_torrent_id: number;
  title: string;
  torrent_hash: string;
};

export type SeedrTask = {
  id: number | string;
  name?: string | null;
  state?: string | null;
  progress?: number | null;
  size?: number | null;
  error?: string | null;
  folder_created_id?: number | string | null;
  torrent_payload?: {
    hash?: string | null;
  } | null;
};

export type SeedrTasksResponse = {
  tasks: SeedrTask[];
};

export type SeedrFolderContentsResponse = {
  id: number | string;
  folders: Array<{
    id: number | string;
    path: string;
    size: number;
  }>;
  files: Array<{
    id: number | string;
    name: string;
    size: number;
  }>;
  space_used: number;
  space_max: number;
};

export type SeedrErrorResponse = {
  status_code?: number;
  reason_phrase?: string;
};
