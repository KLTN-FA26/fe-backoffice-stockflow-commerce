/**
 * Reference lookups — cached via React Query master data.
 *
 * Replaces scattered `.find()` calls in page components.
 * Until React Query is wired up, falls back to mock-data directly.
 */

import { warehouses } from "@/lib/mock-data";

/* ── Build lookup maps (static for now, will use React Query later) ─── */

const warehouseMap = new Map(warehouses.map((w) => [w.warehouseId as string, w]));

/* ── Lookup functions ────────────────────────────────────────────────── */

export function getWarehouseName(id: string): string {
  return warehouseMap.get(id)?.name ?? "—";
}
