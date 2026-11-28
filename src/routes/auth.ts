import { Hono } from "hono";
import { clearSessionCookie, setSessionCookie } from "../lib/session";
import type { Env } from "../types";

const authRoutes = new Hono<Env>();

authRoutes.use("*", async (c, next) => {
  if (!c.env.APP_PASSWORD || !c.env.SESSION_SECRET) {
    return c.json({ error: "Authentication is not configured" }, 500);
  }

  await next();
});

function isPasswordPayload(value: unknown): value is { password: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    "password" in value &&
    typeof value.password === "string" &&
    value.password.length > 0
  );
}

async function passwordsMatch(provided: string, expected: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [providedDigest, expectedDigest] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(provided)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const providedBytes = new Uint8Array(providedDigest);
  const expectedBytes = new Uint8Array(expectedDigest);
  let difference = 0;

  for (let i = 0; i < providedBytes.length; i += 1) {
    difference |= providedBytes[i]! ^ expectedBytes[i]!;
  }

  return difference === 0;
}

authRoutes.post("/login", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid request body" }, 400);
  }

  if (!isPasswordPayload(body)) {
    return c.json({ error: "Invalid request body" }, 400);
  }

  if (!(await passwordsMatch(body.password, c.env.APP_PASSWORD))) {
    return c.json({ error: "Invalid password" }, 401);
  }

  await setSessionCookie(c);
  return c.json({ ok: true });
});

authRoutes.post("/logout", (c) => {
  clearSessionCookie(c);
  return c.json({ ok: true });
});

authRoutes.get("/me", (c) => c.json({ ok: true }));

export default authRoutes;
