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

export type SeedrErrorResponse = {
  status_code?: number;
  reason_phrase?: string;
};
