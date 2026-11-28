import type { MiddlewareHandler } from "hono";
import { hasValidSession } from "../lib/session";
import type { Env } from "../types";

export const authMiddleware: MiddlewareHandler<Env> = async (c, next) => {
  if (!c.env.APP_PASSWORD || !c.env.SESSION_SECRET) {
    return c.json({ error: "Authentication is not configured" }, 500);
  }

  if (!(await hasValidSession(c))) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  await next();
};
