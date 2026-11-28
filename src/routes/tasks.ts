import { Hono } from "hono";
import { createSeedrClient, SeedrApiError } from "../lib/seedr";
import type { Env } from "../types";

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

    return c.json({ error: "Seedr API request failed" }, 502);
  }
});

export default tasksRoutes;
