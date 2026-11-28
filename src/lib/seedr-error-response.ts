import type { Context } from "hono";
import type { Env } from "../types";
import { SeedrApiError } from "./seedr";

export function seedrErrorResponse(
  c: Context<Env>,
  error: SeedrApiError,
) {
  return c.json(
    { error: "Seedr API request failed" },
    error.status === 404 ? 404 : 502,
  );
}
