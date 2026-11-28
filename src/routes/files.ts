import { Hono } from "hono";
import { createSeedrClient, SeedrApiError } from "../lib/seedr";
import { seedrErrorResponse } from "../lib/seedr-error-response";
import type { Env, SeedrFolderContentsResponse } from "../types";

const filesRoutes = new Hono<Env>();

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

export default filesRoutes;
