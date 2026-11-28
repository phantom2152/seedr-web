import { Hono } from "hono";
import { createSeedrClient, SeedrApiError } from "../lib/seedr";
import { seedrErrorResponse } from "../lib/seedr-error-response";
import type { Env, SeedrFolderContentsResponse } from "../types";

const filesRoutes = new Hono<Env>();

function validEntryId(rawId: string): number | null {
  if (!/^\d+$/.test(rawId)) {
    return null;
  }

  const id = Number(rawId);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function mapFolderContents(response: SeedrFolderContentsResponse) {
  return {
    id: Number(response.id),
    folders: response.folders.map((folder) => ({
      id: Number(folder.id),
      name: folder.path,
      size: folder.size,
    })),
    files: response.files.map((file) => ({
      id: Number(file.id),
      name: file.name,
      size: file.size,
    })),
    space: {
      used: response.space_used,
      max: response.space_max,
    },
  };
}

filesRoutes.get("/root", async (c) => {
  if (!c.env.SEEDR_TOKEN) {
    return c.json({ error: "Seedr is not configured" }, 500);
  }

  try {
    const response = await createSeedrClient(c.env.SEEDR_TOKEN).getRoot();
    return c.json(mapFolderContents(response));
  } catch (error: unknown) {
    if (!(error instanceof SeedrApiError)) {
      throw error;
    }

    return seedrErrorResponse(c, error);
  }
});

filesRoutes.get("/file/:id/link", async (c) => {
  const id = validEntryId(c.req.param("id"));
  if (id === null) {
    return c.json({ error: "Invalid file id" }, 400);
  }
  if (!c.env.SEEDR_TOKEN) {
    return c.json({ error: "Seedr is not configured" }, 500);
  }

  try {
    const { url } = await createSeedrClient(c.env.SEEDR_TOKEN).getFileUrl(id);
    c.header("Cache-Control", "no-store");
    return c.json({ url });
  } catch (error: unknown) {
    if (!(error instanceof SeedrApiError)) {
      throw error;
    }

    return seedrErrorResponse(c, error);
  }
});

filesRoutes.post("/folder/:id/link", async (c) => {
  const id = validEntryId(c.req.param("id"));
  if (id === null) {
    return c.json({ error: "Invalid folder id" }, 400);
  }
  if (!c.env.SEEDR_TOKEN) {
    return c.json({ error: "Seedr is not configured" }, 500);
  }

  try {
    const { url } = await createSeedrClient(c.env.SEEDR_TOKEN).createArchive(id);
    c.header("Cache-Control", "no-store");
    return c.json({ url });
  } catch (error: unknown) {
    if (!(error instanceof SeedrApiError)) {
      throw error;
    }

    return seedrErrorResponse(c, error);
  }
});

filesRoutes.get("/folder/:id", async (c) => {
  const rawId = c.req.param("id");
  if (!/^\d+$/.test(rawId)) {
    return c.json({ error: "Invalid folder id" }, 400);
  }

  const id = Number(rawId);
  if (!Number.isSafeInteger(id)) {
    return c.json({ error: "Invalid folder id" }, 400);
  }

  if (!c.env.SEEDR_TOKEN) {
    return c.json({ error: "Seedr is not configured" }, 500);
  }

  try {
    const response = await createSeedrClient(c.env.SEEDR_TOKEN).getFolder(id);
    return c.json(mapFolderContents(response));
  } catch (error: unknown) {
    if (!(error instanceof SeedrApiError)) {
      throw error;
    }

    return seedrErrorResponse(c, error);
  }
});

filesRoutes.delete("/file/:id", async (c) => {
  const id = validEntryId(c.req.param("id"));
  if (id === null) {
    return c.json({ error: "Invalid file id" }, 400);
  }
  if (!c.env.SEEDR_TOKEN) {
    return c.json({ error: "Seedr is not configured" }, 500);
  }

  try {
    await createSeedrClient(c.env.SEEDR_TOKEN).deleteFile(id);
    return c.json({ ok: true });
  } catch (error: unknown) {
    if (!(error instanceof SeedrApiError)) {
      throw error;
    }

    return seedrErrorResponse(c, error);
  }
});

filesRoutes.delete("/folder/:id", async (c) => {
  const id = validEntryId(c.req.param("id"));
  if (id === null) {
    return c.json({ error: "Invalid folder id" }, 400);
  }
  if (!c.env.SEEDR_TOKEN) {
    return c.json({ error: "Seedr is not configured" }, 500);
  }

  try {
    await createSeedrClient(c.env.SEEDR_TOKEN).deleteFolder(id);
    return c.json({ ok: true });
  } catch (error: unknown) {
    if (!(error instanceof SeedrApiError)) {
      throw error;
    }

    return seedrErrorResponse(c, error);
  }
});

export default filesRoutes;
