/**
 * Shipping — mảnh zod dùng chung cho mọi DTO của module (tách khỏi `schemas.ts` để các file DTO con không import vòng).
 */

import { z } from "zod";

export const count = z.number().int().min(0);
export const measure = z.number().nonnegative();
export const isoInstant = z.iso.datetime({ offset: true });

export function tolerantEnum<const T extends readonly [string, ...string[]]>(values: T) {
  return z.enum([...values, "UNKNOWN"]).catch("UNKNOWN");
}
