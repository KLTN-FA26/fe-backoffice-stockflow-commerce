/**
 * Hợp đồng P6 — Quản lý kho sửa kết quả giao (`POST /fulfillment/shipments/{id}/delivery-outcome-correction`) và huỷ / sửa thùng
 * của sự cố (`…/loads/{id}/incidents/{incidentId}/…`): chạy handler mock thật rồi parse bằng schema FE (docs 09 §4.3 bước 10,
 * §5.1, BR-53). Bản ghi của tài xế không đổi; kết quả mới ở `deliveryRecord.current`, lần sửa ở `corrections[]` (mới nhất trước).
 */

import { beforeEach, describe, expect, it } from "vitest";

import {
  FULFILLMENT_DELIVERY_CORRECTION_PERMISSIONS,
  FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS,
} from "@/constants";
import { resolveMockRoute } from "@/lib/api/mock-adapter";
import { getDispatchState, resetDispatchMockStore } from "@/lib/api/mock-dispatch-store";
import { registerDispatchMockRoutes } from "@/lib/api/mock-routes-dispatch";
import { MOCK_USER_GRANTS } from "@/lib/api/mock-user-grants";
import { useAuthStore } from "@/lib/auth/auth-store";

import { beLoadSchema } from "./load-schemas";
import { beShipmentPageSchema, beShipmentSchema } from "./schemas";
import { mockDeliverOnBehalf, mockEvidence } from "./__fixtures__/mock-evidence";

import type { AxiosRequestConfig } from "axios";
import type { PermissionCode } from "@/lib/auth";
import type { Shipment } from "./types";

registerDispatchMockRoutes();

const SHIPMENTS = "/fulfillment/shipments";
const OUTCOME = FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS;
const MANAGER: PermissionCode[] = [
  FULFILLMENT_DELIVERY_CORRECTION_PERMISSIONS.update,
  OUTCOME.update,
  OUTCOME.approve,
];

async function call(method: string, url: string, data?: unknown, params?: unknown) {
  const route = resolveMockRoute(method, url);
  if (!route) throw new Error(`Không có route mock ${method} ${url}`);
  const config = {
    url,
    data: data === undefined ? data : JSON.stringify(data),
    params,
    _mockParams: route.params,
  };
  return route.handler(config as AxiosRequestConfig);
}

function actAs(grants: readonly PermissionCode[]) {
  MOCK_USER_GRANTS["u-test"] = grants;
  useAuthStore.setState({
    user: {
      userId: "u-test",
      fullName: "T",
      email: "t@t.vn",
      roles: [],
      username: "t",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    status: "authenticated",
  });
}

const errorCode = (res: { data: unknown }) => (res.data as { errorCode?: string }).errorCode;
const correct = async (data: Shipment, body: Record<string, unknown>, files = true) => {
  const id = data.shipment.shipmentId;
  return call("POST", `${SHIPMENTS}/${id}/delivery-outcome-correction`, {
    evidenceUploadIds: files ? await mockEvidence(call, id, "outcome", "POD") : [],
    version: data.shipment.version,
    ...body,
  });
};

/** Một lô đã giao đủ (Quản lý kho nhập thay "đã giao" lên một lô đã bàn giao của seed). */
async function delivered(): Promise<Shipment> {
  actAs(MANAGER);
  const rows = beShipmentPageSchema.parse(
    (await call("GET", SHIPMENTS, undefined, { size: "200", status: "HANDED_OVER" })).data,
  ).items;
  const row = rows.find((r) => r.loadId) ?? rows[0];
  // Có ngoại lệ cần cả thùng nhận lẫn thùng thiếu: lô của seed chỉ một thùng → thêm một thùng
  const seeded = (await getDispatchState()).shipments.get(row?.shipmentId ?? "");
  const first = seeded?.parcels[0];
  if (seeded && first && seeded.parcels.length < 2) {
    seeded.parcels.push({
      ...first,
      packageId: `${first.packageId}-2`,
      labelCode: `${first.labelCode}-2`,
    });
  }
  const done = beShipmentSchema.parse(
    (await mockDeliverOnBehalf(call, row?.shipmentId ?? "")).data,
  );
  expect(done.shipment.status).toBe("DELIVERED");
  return done;
}

const lastMissing = (data: Shipment) =>
  data.packages.map((p, i) => ({
    packageId: p.packageId,
    outcome: i === data.packages.length - 1 ? "MISSING" : "RECEIVED",
  }));
const incidentFor = (data: Shipment) => [
  {
    type: "LOST",
    cause: "Rơi dọc đường",
    packageIds: [data.packages.at(-1)?.packageId],
    photoUploadIds: [],
  },
];

beforeEach(() => resetDispatchMockStore());

describe("hợp đồng P6 — sửa kết quả giao (mock)", () => {
  it("đã giao → có ngoại lệ: current + corrections[0], bản ghi của tài xế giữ nguyên; rồi → đã giao lại (mới nhất trước)", async () => {
    const done = await delivered();
    const all = done.packages.length;
    expect(all).toBeGreaterThan(1);
    const dwe = beShipmentSchema.parse(
      (
        await correct(done, {
          outcome: "DELIVERED_WITH_EXCEPTIONS",
          reason: "Khách báo thiếu thùng cuối",
          cartons: lastMissing(done),
          incidents: incidentFor(done),
        })
      ).data,
    );
    expect(dwe.shipment.status).toBe("DELIVERED_WITH_EXCEPTIONS");
    expect(dwe.deliveryRecord?.result).toBe("DELIVERED");
    expect(dwe.deliveryRecord?.current).toMatchObject({
      status: "DELIVERED_WITH_EXCEPTIONS",
      receivedCartons: all - 1,
      missingCartons: 1,
    });
    expect(dwe.corrections[0]).toMatchObject({
      fromStatus: "DELIVERED",
      toStatus: "DELIVERED_WITH_EXCEPTIONS",
      receivedBefore: all,
      receivedAfter: all - 1,
      reason: "Khách báo thiếu thùng cuối",
    });
    expect(dwe.corrections[0]?.files).toHaveLength(1);

    const back = beShipmentSchema.parse(
      (await correct(dwe, { outcome: "DELIVERED", reason: "Tìm thấy thùng" })).data,
    );
    expect(back.corrections.map((c) => c.toStatus)).toEqual([
      "DELIVERED",
      "DELIVERED_WITH_EXCEPTIONS",
    ]);
    expect(back.corrections[0]).toMatchObject({ receivedBefore: all - 1, receivedAfter: all });
  });

  it("mã lỗi theo hợp đồng: quyền, lý do, file, sự cố, version, không đổi gì", async () => {
    const done = await delivered();
    const dweBody = {
      outcome: "DELIVERED_WITH_EXCEPTIONS",
      reason: "x",
      cartons: lastMissing(done),
    };
    actAs([OUTCOME.update]);
    expect((await correct(done, { ...dweBody, incidents: incidentFor(done) })).status).toBe(403);
    actAs(MANAGER);
    expect(errorCode(await correct(done, { ...dweBody, reason: "" }))).toBe("VALIDATION_FAILED");
    expect(errorCode(await correct(done, dweBody, false))).toBe("DELIVERY_FILES_INVALID");
    expect(errorCode(await correct(done, dweBody))).toBe("DELIVERY_INCIDENT_REQUIRED");
    expect(
      errorCode(await correct({ ...done, shipment: { ...done.shipment, version: 0 } }, dweBody)),
    ).toBe("OPTIMISTIC_LOCK");
    expect(errorCode(await correct(done, { outcome: "DELIVERED", reason: "x" }))).toBe(
      "DELIVERY_CORRECTION_NOTHING_CHANGED",
    );
    const dwe = beShipmentSchema.parse(
      (await correct(done, { ...dweBody, incidents: incidentFor(done) })).data,
    );
    expect(errorCode(await correct(dwe, dweBody))).toBe("DELIVERY_CORRECTION_NOTHING_CHANGED");
  });

  it("huỷ sự cố đang phủ thùng thiếu → 400 DELIVERY_INCIDENT_REQUIRED; sửa thùng giữ phủ → 200", async () => {
    const done = await delivered();
    const dwe = beShipmentSchema.parse(
      (
        await correct(done, {
          outcome: "DELIVERED_WITH_EXCEPTIONS",
          reason: "x",
          cartons: lastMissing(done),
          incidents: incidentFor(done),
        })
      ).data,
    );
    const loadId = dwe.shipment.loadId ?? "";
    const load = beLoadSchema.parse((await call("GET", `/fulfillment/loads/${loadId}`)).data);
    const incident = load.incidents.at(-1);
    const base = `/fulfillment/loads/${loadId}/incidents/${incident?.incidentId}`;
    const refused = await call("POST", `${base}/cancellation`, { reason: "Ghi nhầm" });
    expect(errorCode(refused)).toBe("DELIVERY_INCIDENT_REQUIRED");
    const missingId = dwe.packages.at(-1)?.packageId;
    const firstId = dwe.packages[0]?.packageId;
    const kept = await call("PUT", `${base}/packages`, { packageIds: [missingId, firstId] });
    expect(kept.status).toBe(200);
    expect(beLoadSchema.parse(kept.data).incidents.at(-1)?.packages).toHaveLength(2);
  });
});
