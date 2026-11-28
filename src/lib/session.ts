import { deleteCookie, getSignedCookie, setSignedCookie } from "hono/cookie";
import type { Context } from "hono";
import type { Env } from "../types";

const SESSION_COOKIE = "session";
const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "Strict" as const,
  path: "/",
  maxAge: SESSION_DURATION_MS / 1000,
};

export async function setSessionCookie(c: Context<Env>): Promise<void> {
  const expiresAt = String(Date.now() + SESSION_DURATION_MS);
  await setSignedCookie(
    c,
    SESSION_COOKIE,
    expiresAt,
    c.env.SESSION_SECRET,
    COOKIE_OPTIONS,
  );
}

export async function hasValidSession(c: Context<Env>): Promise<boolean> {
  const value = await getSignedCookie(c, c.env.SESSION_SECRET, SESSION_COOKIE);
  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    return false;
  }

  const expiresAt = Number(value);
  return Number.isSafeInteger(expiresAt) && expiresAt > Date.now();
}

export function clearSessionCookie(c: Context<Env>): void {
  deleteCookie(c, SESSION_COOKIE, {
    httpOnly: true,
    secure: true,
    sameSite: "Strict",
    path: "/",
  });
}
