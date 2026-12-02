/**
 * Mock routes — công tắc ghép đơn trên xe (HOP-DONG-API §3.2 S4–S6; BE #569 bỏ ngân sách / ngưỡng duyệt, yêu cầu duyệt vượt
 * ngân sách và báo cáo lãi lỗ). Chỉ dùng khi USE_MOCK=true. Quyền lấy từ phiên mock như BE `@RequiresPermission`.
 */

import { FREIGHT_API } from "@/constants/freight";
import { CONSOLIDATION_SETTING_PERMISSIONS } from "@/constants/permissions";

import { registerMockRoute } from "./mock-adapter";
import { MOCK_DISPATCHER } from "./mock-dispatch-store";
import { freightMock } from "./mock-freight-store";
import { bodyOf, fail, ok, pageOf, queryOf, text } from "./mock-route-utils";
import { currentActor } from "./mock-routes-fulfillment-store";

import type { AxiosRequestConfig } from "axios";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { MockResponseShape } from "./mock-route-utils";

const forbidden = () => fail(403, "FORBIDDEN", "Access denied");
const stamp = () => new Date().toISOString();
const page = (config: AxiosRequestConfig) => {
  const q = queryOf(config);
  return { page: Number(q.get("page") ?? 0), size: Number(q.get("size") ?? 10) };
};

async function guarded(
  permission: PermissionCode,
  apply: () => MockResponseShape | Promise<MockResponseShape>,
): Promise<MockResponseShape> {
  const actor = await currentActor();
  return actor.can(permission) ? apply() : forbidden();
}

function registerSettingRoutes() {
  const C = CONSOLIDATION_SETTING_PERMISSIONS;
  registerMockRoute("GET", FREIGHT_API.consolidationSetting, () =>
    guarded(C.read, () => ok(freightMock.consolidation)),
  );
  registerMockRoute("GET", FREIGHT_API.consolidationSettingChanges, (config) =>
    guarded(C.read, () => {
      const p = page(config);
      return ok(pageOf(freightMock.consolidationChanges, p.page, p.size));
    }),
  );
  registerMockRoute("PUT", FREIGHT_API.consolidationSetting, (config) =>
    guarded(C.update, () => {
      const body = bodyOf(config);
      const current = freightMock.consolidation;
      if (body.version !== current.version) return fail(409, "OPTIMISTIC_LOCK", "Stale version");
      const allowed = body.consolidationAllowed === true;
      if (allowed === current.consolidationAllowed) return ok(current);
      freightMock.consolidationChanges.unshift({
        id: `csc-${freightMock.consolidationChanges.length + 1}`,
        changedAt: stamp(),
        changedByName: MOCK_DISPATCHER,
        allowedBefore: current.consolidationAllowed,
        allowedAfter: allowed,
        note: text(body.note) || null,
      });
      freightMock.consolidation = {
        consolidationAllowed: allowed,
        version: current.version + 1,
        updatedAt: stamp(),
        updatedByName: MOCK_DISPATCHER,
      };
      return ok(freightMock.consolidation);
    }),
  );
}

export function registerFreightMockRoutes(): void {
  registerSettingRoutes();
}
