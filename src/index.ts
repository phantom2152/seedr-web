import { Hono } from "hono";
import type { Env } from "./types";

const app = new Hono<Env>();

app.get("/api/health", (c) => c.json({ ok: true }));
app.all("/api/*", (c) => c.json({ error: "Not found" }, 404));

export default app;
