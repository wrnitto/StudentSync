import { z } from "zod";
import { HttpError } from "./httpError.js";

export const uuid = z.string().uuid();
export const isoDateTime = z.string().datetime({ offset: true });
export const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a hex value like #2563EB");

export function parseBody(schema, body) {
  const result = schema.safeParse(body ?? {});
  if (!result.success) {
    throw new HttpError(400, "Validation failed", result.error.flatten().fieldErrors);
  }
  return result.data;
}

export function parseId(value, what = "id") {
  const result = uuid.safeParse(value);
  if (!result.success) throw new HttpError(400, `Invalid ${what}`);
  return result.data;
}
