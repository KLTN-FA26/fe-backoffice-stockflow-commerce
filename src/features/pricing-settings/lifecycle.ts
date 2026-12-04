import { PRICING_SETTINGS_PERMISSIONS as P } from "@/constants/pricing-settings";

import type { PermissionCode } from "@/lib/auth";

// Settings have no document lifecycle. Backend re-checks READ/UPDATE on every request.
export function pricingActions(can: (code: PermissionCode) => boolean) {
  return { read: can(P.read), edit: can(P.read) && can(P.update) };
}
