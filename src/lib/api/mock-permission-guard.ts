import { fail } from "./mock-route-utils";
import { currentActor } from "./mock-routes-fulfillment-store";

import type { MockResponseShape } from "./mock-route-utils";
import type { PermissionCode } from "@/lib/auth";

/** Runs a mock handler only for an actor holding `permission`, else the BE's 403 (as `@RequiresPermission`). */
export async function permissionGuard(
  permission: PermissionCode,
  run: () => MockResponseShape | Promise<MockResponseShape>,
) {
  const actor = await currentActor();
  return actor.can(permission)
    ? run()
    : fail(403, "FORBIDDEN", "Bạn không có quyền thực hiện thao tác này.");
}
