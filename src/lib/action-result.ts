import { ZodError } from "zod";
import { AuthorizationError } from "./rbac";

export type ActionResult<T = void> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

export function toActionError(err: unknown): { ok: false; error: string } {
  if (err instanceof AuthorizationError) {
    return { ok: false, error: err.message };
  }
  if (err instanceof ZodError) {
    return {
      ok: false,
      error: err.issues.map((i) => i.message).join("; "),
    };
  }
  if (err instanceof Error) {
    return { ok: false, error: err.message };
  }
  return { ok: false, error: "An unexpected error occurred" };
}
