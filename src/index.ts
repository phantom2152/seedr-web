import { Hono } from "hono";
import { authMiddleware } from "./middleware/auth";
import authRoutes from "./routes/auth";
import filesRoutes from "./routes/files";
import tasksRoutes from "./routes/tasks";
import type { Env } from "./types";

const app = new Hono<Env>();

const publicAuthPaths = new Set([
  "POST /api/auth/login",
  "POST /api/auth/logout",
]);

app.use("/api/*", async (c, next) => {
  const request = `${c.req.method} ${c.req.path}`;
  if (request === "GET /api/health" || publicAuthPaths.has(request)) {
    await next();
    return;
  }

  return authMiddleware(c, next);
});

app.get("/api/health", (c) => c.json({ ok: true }));
app.route("/api/auth", authRoutes);
app.route("/api/tasks", tasksRoutes);
app.route("/api/files", filesRoutes);
app.all("/api/*", (c) => c.json({ error: "Not found" }, 404));

export default app;
