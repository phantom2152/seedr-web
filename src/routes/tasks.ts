import { Hono } from "hono";
import { createSeedrClient, SeedrApiError } from "../lib/seedr";
import type { Env, SeedrTask } from "../types";

const tasksRoutes = new Hono<Env>();

function isMagnetPayload(value: unknown): value is { magnet: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    "magnet" in value &&
    typeof value.magnet === "string"
  );
}

function toNumberOrNull(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function mapTask(task: SeedrTask) {
  return {
    id: Number(task.id),
    name: task.name ?? null,
    state: task.state ?? null,
    progress: task.progress ?? null,
    size: task.size ?? null,
    error: task.error ?? null,
    folderId: toNumberOrNull(task.folder_created_id),
    hash: task.torrent_payload?.hash ?? null,
  };
}

tasksRoutes.get("/", async (c) => {
  if (!c.env.SEEDR_TOKEN) {
    return c.json({ error: "Seedr is not configured" }, 500);
  }

  try {
    const response = await createSeedrClient(c.env.SEEDR_TOKEN).listTasks();
    return c.json({ tasks: response.tasks.map(mapTask) });
  } catch (error: unknown) {
    if (!(error instanceof SeedrApiError)) {
      throw error;
    }

    return c.json(
      { error: "Seedr API request failed" },
      error.status === 404 ? 404 : 502,
    );
  }
});

tasksRoutes.post("/", async (c) => {
  if (!c.env.SEEDR_TOKEN) {
    return c.json({ error: "Seedr is not configured" }, 500);
  }

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid request body" }, 400);
  }

  if (!isMagnetPayload(body)) {
    return c.json({ error: "Invalid request body" }, 400);
  }

  const magnet = body.magnet.trim();
  if (
    magnet.length >= 4000 ||
    !magnet.startsWith("magnet:?") ||
    !magnet.includes("xt=urn:btih:")
  ) {
    return c.json({ error: "Invalid magnet link" }, 400);
  }

  const seedr = createSeedrClient(c.env.SEEDR_TOKEN);
  try {
    const user = await seedr.getUser();
    const { active_torrents, max_torrents } = user.account.features;
    if (active_torrents >= max_torrents) {
      return c.json({ error: "Seedr active torrent limit reached" }, 409);
    }

    const task = await seedr.addMagnet(magnet);
    return c.json({
      ok: true,
      id: task.user_torrent_id,
      title: task.title,
      hash: task.torrent_hash,
    });
  } catch (error: unknown) {
    if (!(error instanceof SeedrApiError)) {
      throw error;
    }

    if (
      error.status === 413 &&
      error.reason_phrase === "queue_full_added_to_wishlist"
    ) {
      return c.json(
        { error: "The torrent was added to the Seedr wishlist." },
        409,
      );
    }

    if (error.status === 400 && error.reason_phrase === "bad_magnet") {
      return c.json({ error: "Invalid magnet link" }, 400);
    }

    return c.json(
      { error: "Seedr API request failed" },
      error.status === 404 ? 404 : 502,
    );
  }
});

tasksRoutes.delete("/:id", async (c) => {
  const rawId = c.req.param("id");
  if (!/^\d+$/.test(rawId)) {
    return c.json({ error: "Invalid task id" }, 400);
  }

  const id = Number(rawId);
  if (!Number.isSafeInteger(id)) {
    return c.json({ error: "Invalid task id" }, 400);
  }

  if (!c.env.SEEDR_TOKEN) {
    return c.json({ error: "Seedr is not configured" }, 500);
  }

  try {
    await createSeedrClient(c.env.SEEDR_TOKEN).deleteTask(id);
    return c.json({ ok: true });
  } catch (error: unknown) {
    if (!(error instanceof SeedrApiError)) {
      throw error;
    }

    return c.json(
      { error: "Seedr API request failed" },
      error.status === 404 ? 404 : 502,
    );
  }
});

export default tasksRoutes;
