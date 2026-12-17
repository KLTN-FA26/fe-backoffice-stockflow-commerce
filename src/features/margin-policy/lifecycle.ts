import { MARGIN_POLICY_PERMISSIONS as P } from "./pending-shared";

import type { PermissionCode } from "@/lib/auth";
import type { ProductTypePolicy } from "./types";

/**
 * The policy has no document lifecycle: what a user may do is the permission alone (seed V20270420000400: SM, KT, ĐP,
 * AD read; SM, AD update). The impact preview is an UPDATE endpoint too. Backend phải re-check on every request.
 */
export function marginActions(can: (code: PermissionCode) => boolean) {
  const read = can(P.read);
  return { read, edit: read && can(P.update) };
}

/** Row actions of a print product type: set a pair, or change / remove the one it has. */
export function typePairActions(type: ProductTypePolicy, canEdit: boolean) {
  if (!canEdit) return [];
  return type.pair ? (["edit", "remove"] as const) : (["set"] as const);
}
