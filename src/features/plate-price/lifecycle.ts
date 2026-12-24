import { PLATE_PRICE_PERMISSIONS as P } from "@/constants";

import type { PermissionCode } from "@/lib/auth";
import type { PlatePriceRow } from "./types";

/**
 * The list has no document lifecycle: what a user may do is the permission alone (Sales, coordinator and accountant read,
 * Sales Manager and Admin change). Backend phải re-check on every request.
 */
export function platePriceActions(can: (code: PermissionCode) => boolean) {
  const read = can(P.read);
  return { read, edit: read && can(P.update) };
}

export type PlatePriceRowAction = "set" | "edit" | "addType" | "remove";

/** Row actions: a price is set, changed or removed; a method's general line also opens a price for one more product type. */
export function platePriceRowActions(
  row: PlatePriceRow,
  canEdit: boolean,
  hasFreeTypes: boolean,
): PlatePriceRowAction[] {
  if (!canEdit) return [];
  return [
    row.price ? "edit" : "set",
    ...(row.productTypeId === null && hasFreeTypes ? (["addType"] as const) : []),
    ...(row.price ? (["remove"] as const) : []),
  ];
}
