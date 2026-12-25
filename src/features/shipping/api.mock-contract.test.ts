/**
 * Contract mock giao nguyên chuyến cho bên vận chuyển (BE sau đợt bỏ gửi kiện 2026-11-08): chạy handler mock thật qua
 * `resolveMockRoute` rồi parse bằng schema FE — đảm bảo màn demo và hợp đồng FE không lệch nhau, và mock giữ đúng mã
 * lỗi / mã quyền BE. Mọi chuyến là một xe của kế hoạch xếp xe. Phân xe & tài xế (hợp đồng P2, XR-2): `api.mock-assignment.test.ts`.
 */

import { beforeEach, describe, expect, it } from "vitest";

import {
  FULFILLMENT_TRACKING_MILESTONE_PERMISSIONS,
  FULFILLMENT_CONTROLLED_CANCELLATION_PERMISSIONS,
  FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS,
  FULFILLMENT_DISPATCH_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
} from "@/constants";
import { resolveMockRoute } from "@/lib/api/mock-adapter";
import { getDispatchState, resetDispatchMockStore } from "@/lib/api/mock-dispatch-store";
import { registerDispatchMockRoutes } from "@/lib/api/mock-routes-dispatch";
import { MOCK_USER_GRANTS } from "@/lib/api/mock-user-grants";
import { useAuthStore } from "@/lib/auth/auth-store";

import {
  beControlledCancelSchema,
  beLoadPageSchema,
  beLoadSchema,
  beManifestSchema,
} from "./load-schemas";
import { beShipmentCartonListSchema } from "./delivery-record-schemas";
import { beShipmentPageSchema, beShipmentSchema } from "./schemas";
import { mockDeliverOnBehalf, mockEvidence } from "./__fixtures__/mock-evidence";

import type { AxiosRequestConfig } from "axios";
import type { PermissionCode } from "@/lib/auth";
import type { Load } from "./types";

registerDispatchMockRoutes();

async function call(method: string, url: string, data?: unknown, params?: unknown) {
  const route = resolveMockRoute(method, url);
  if (!route) throw new Error(`Không có route mock ${method} ${url}`);
  const config = {
    url,
    data: data === undefined || data instanceof FormData ? data : JSON.stringify(data),
    params,
    _mockParams: route.params,
  };
  return route.handler(config as AxiosRequestConfig);
}

/**
 * Bộ quyền theo seed BE (mock backend cổng theo mã quyền, lấy từ `MOCK_USER_GRANTS[userId]`): nhân viên kho phân xe / in bộ
 * chứng từ / bàn giao, quản lý kho thêm huỷ có kiểm soát (chuyến cũ) + ghi hàng hoàn, điều phối ghi kết quả giao.
 */
const DISPATCH = FULFILLMENT_DISPATCH_PERMISSIONS.update;
const CONTROLLED = FULFILLMENT_CONTROLLED_CANCELLATION_PERMISSIONS.update;
const WAREHOUSE_STAFF: PermissionCode[] = [DISPATCH];
const WAREHOUSE_MANAGER: PermissionCode[] = [
  ...WAREHOUSE_STAFF,
  CONTROLLED,
  FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS.update,
  FULFILLMENT_TRACKING_MILESTONE_PERMISSIONS.update,
];
const ORDER_COORDINATOR: PermissionCode[] = Object.values(FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS);
const READ_SHIPMENTS: PermissionCode[] = [SHIPMENT_PERMISSIONS.read];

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

const SHIPMENTS = "/fulfillment/shipments";
const LOADS = "/fulfillment/loads";
// Seed `mock-dispatch-ftl-store.ts`
const PLANNED_CLEAN = "LD-2026-F003";
const ASSIGNED_UNPRINTED = "LD-2026-F002";
const LOADING = "LD-2026-F001";
const CANCELLED_BOOKED = "LD-2026-F004";
/** Chuyến cũ đã đặt xe thuê ngoài, migration P2 đưa về PLANNED (thông tin đặt xe chỉ đọc). */
const PLANNED_LEGACY = "LD-2026-F005";
const DISPATCHED = "LD-2026-F006";

interface ErrorBody {
  errorCode?: string;
  fieldErrors?: { field: string; message: string }[];
  details?: { orders?: Record<string, unknown>[] };
}
const errorBody = (res: { data: unknown }) => res.data as ErrorBody;
const errorCode = (res: { data: unknown }) => errorBody(res).errorCode;

const post = (id: string, path: string, data?: unknown) =>
  call("POST", `${LOADS}/${id}/${path}`, data);
const readLoad = async (id: string): Promise<Load> =>
  beLoadSchema.parse((await call("GET", `${LOADS}/${id}`)).data);
/** Mã chuyến hệ thống cấp khi chốt kế hoạch (BR-24): `SFC-<mã kho>-<YYMMDD>-<3 số>-<số kiểm tra>`. */
const TRIP_CODE = /^SFC-[A-Z0-9]+-\d{6}-\d{3}-\d$/;
/** Thân bàn giao mới (SPEC 04/12/2026 §4.3): không còn người ký / `signed`; tick từng chứng từ của lần in. */
const handoverBody = (version: number, extra: Record<string, unknown> = {}) => ({
  version,
  printId: "00000000-0000-4000-8000-000000000000",
  confirmedDocuments: [],
  ...extra,
});
/** Thân bàn giao đúng: phiên bản + lần in hiện tại + tick đủ chứng từ của lần in. */
const confirmBody = (load: Load, extra: Record<string, unknown> = {}) =>
  handoverBody(load.version, {
    printId: load.documentPack?.printId,
    confirmedDocuments: (load.documentPack?.documents ?? []).map((document) => document.key),
    ...extra,
  });
/** In bộ chứng từ rồi đọc lại chuyến (có `documentPack`). */
async function printPackOf(id: string): Promise<Load> {
  expect((await post(id, "document-pack")).status).toBe(200);
  const load = await readLoad(id);
  expect(load.documentPack).toBeDefined();
  return load;
}

interface OptionsBody {
  vehicles: { vehicleId: string; plate: string; busyLoadId?: string }[];
  drivers: { userId: string; name: string; busyLoadId?: string }[];
}
/** Phân xe & tài xế rảnh đầu tiên (hợp đồng P2) cho chuyến PLANNED → ASSIGNED. */
async function assignFree(id: string): Promise<Load> {
  const options = (await call("GET", `${LOADS}/${id}/assignment-options`)).data as OptionsBody;
  const vehicle = options.vehicles.find((v) => !v.busyLoadId);
  const driver = options.drivers.find((d) => !d.busyLoadId);
  const load = await readLoad(id);
  const res = await post(id, "assignment", {
    vehicleId: vehicle?.vehicleId,
    driverUserId: driver?.userId,
    version: load.version,
  });
  expect(res.status).toBe(200);
  return beLoadSchema.parse(res.data);
}

beforeEach(() => {
  resetDispatchMockStore();
  actAs(WAREHOUSE_MANAGER);
});

describe("mock giao nguyên chuyến khớp schema FE", () => {
  it("lô giao, chuyến, biên bản, chi tiết lô đều parse được, phủ đủ tình huống và không còn hãng", async () => {
    const shipments = beShipmentPageSchema.parse(
      (await call("GET", SHIPMENTS, undefined, { size: "200" })).data,
    ).items;
    expect(new Set(shipments.map((s) => s.status))).toEqual(
      new Set(["READY_TO_DISPATCH", "HANDED_OVER", "DELIVERY_FAILED", "CANCELLED"]),
    );
    const loads = beLoadPageSchema.parse(
      (await call("GET", LOADS, undefined, { size: "50" })).data,
    ).items;
    expect(new Set(loads.map((l) => l.status))).toEqual(
      new Set(["PLANNED", "ASSIGNED", "LOADING", "DISPATCHED", "CANCELLED"]),
    );
    // Mọi chuyến là một xe của kế hoạch xếp xe; không còn trường `mode`
    expect(loads.every((l) => l.loadPlanCode && l.vehicleSeq)).toBe(true);
    expect(new Set(loads.map((l) => l.loadPlanCode))).toEqual(
      new Set(["LP-2026-0001", "LP-2026-0002"]),
    );
    // BR-24: chuyến mới mang mã chuyến SFC-…, không có mã vận đơn; chuyến cũ giữ LD-… và mã vận đơn (chỉ đọc)
    const byId = (id: string) => loads.find((l) => l.loadId === id);
    expect(byId(PLANNED_CLEAN)?.code).toMatch(TRIP_CODE);
    expect(byId(ASSIGNED_UNPRINTED)?.code).toMatch(TRIP_CODE);
    expect(byId(PLANNED_CLEAN)?.waybillNo).toBeUndefined();
    expect(byId(ASSIGNED_UNPRINTED)?.waybillNo).toBeUndefined();
    expect(byId(LOADING)?.code).toBe(LOADING);
    expect(byId(DISPATCHED)?.waybillNo).toBe("GHN-250000");
    // Chuyến đã phân xe: xe + tài xế của kho, biển số / tài xế chụp lên chuyến (q2)
    const assigned = byId(ASSIGNED_UNPRINTED);
    expect(assigned?.assignedVehicle?.plate).toBe(assigned?.vehiclePlate);
    expect(assigned?.assignedDriver?.name).toBe(assigned?.driverName);
    // Chuyến cũ về PLANNED vẫn còn thông tin đặt xe chỉ đọc
    const legacy = await readLoad(PLANNED_LEGACY);
    expect(legacy).toMatchObject({ status: "PLANNED", bookedPrice: 2_300_000 });
    expect(legacy.waybillNo).toMatch(TRIP_CODE);
    expect(JSON.stringify(loads)).not.toMatch(/carrier(Id|Name|Code)/);
    expect(JSON.stringify(shipments)).not.toMatch(/carrier(Id|Name|Code)/);

    const manifest = beManifestSchema.parse(
      (await call("GET", `${LOADS}/${LOADING}/manifest`)).data,
    );
    expect(manifest).toMatchObject({ loadPlanCode: "LP-2026-0001", vehicleSeq: 1 });
    expect(manifest.loadCode).toBe(LOADING);
    expect(JSON.stringify(manifest)).not.toMatch(/carrier(Code|Name|Contact)/);
    expect(manifest.shipments.length).toBeGreaterThan(0);
    // Biên bản theo xe: chỉ kiện kế hoạch xếp lên xe này, không COD
    const load = await readLoad(LOADING);
    expect(manifest.packageCount).toBe(load.expectedPackageCount);
    expect(Object.keys(manifest.shipments[0] ?? {})).not.toContain("codAmount");

    const detail = beShipmentSchema.parse(
      (await call("GET", `${SHIPMENTS}/${shipments[0]?.shipmentId}`)).data,
    );
    expect(detail.timeline.length).toBeGreaterThan(0);
  });

  it("danh sách chuyến lọc theo trạng thái / mã chuyến / biển số / mã kế hoạch; chuyến không tồn tại → 404 LOAD_NOT_FOUND", async () => {
    const list = async (params: Record<string, string>) =>
      beLoadPageSchema.parse((await call("GET", LOADS, undefined, { size: "50", ...params })).data)
        .items;
    expect((await list({ status: "LOADING" })).map((l) => l.loadId)).toEqual([LOADING]);
    expect((await list({ status: "ASSIGNED" })).map((l) => l.loadId)).toEqual([ASSIGNED_UNPRINTED]);
    expect((await list({ search: "f001" })).map((l) => l.loadId)).toEqual([LOADING]);
    expect((await list({ search: "29c-123" })).map((l) => l.loadId)).toEqual([LOADING]);
    expect((await list({ search: "LP-2026-0002" })).map((l) => l.loadId).sort()).toEqual([
      PLANNED_LEGACY,
      DISPATCHED,
    ]);
    expect(await list({ warehouseId: "wh-none" })).toEqual([]);
    const res = await call("GET", `${LOADS}/LOAD-NOPE`);
    expect(res.status).toBe(404);
    expect(errorCode(res)).toBe("LOAD_NOT_FOUND");
  });
});

describe("mock chuyến xe — phân xe & tài xế → in bộ chứng từ → bàn giao", () => {
  it("luồng vui trên xe có đơn sạch: phân xe → in bộ chứng từ → tick đủ → bàn giao; lô HANDED_OVER; xác nhận lại là vô hại", async () => {
    const planned = await readLoad(PLANNED_CLEAN);
    expect(planned.status).toBe("PLANNED");
    // BR-23: chưa phân xe thì không in / bàn giao được
    expect(errorCode(await post(PLANNED_CLEAN, "document-pack"))).toBe("LOAD_NOT_ASSIGNED");
    expect(errorCode(await post(PLANNED_CLEAN, "handover", handoverBody(planned.version)))).toBe(
      "LOAD_NOT_ASSIGNED",
    );
    const booked = await assignFree(PLANNED_CLEAN);
    expect(booked.status).toBe("ASSIGNED");
    expect(booked.assignedAt).toBeDefined();
    expect(booked).not.toHaveProperty("bookedPrice");
    // Chưa in bộ chứng từ thì chưa bàn giao được
    expect(errorCode(await post(PLANNED_CLEAN, "handover", handoverBody(booked.version)))).toBe(
      "LOAD_DOCUMENTS_NOT_PRINTED",
    );

    const printed = await printPackOf(PLANNED_CLEAN);
    expect(printed.documentPack?.current).toBe(true);
    // Chưa tick đủ → 409 kèm danh sách chứng từ còn thiếu
    const untouched = await post(
      PLANNED_CLEAN,
      "handover",
      confirmBody(printed, { confirmedDocuments: [] }),
    );
    expect(errorCode(untouched)).toBe("LOAD_DOCUMENTS_NOT_CONFIRMED");

    const done = beLoadSchema.parse(
      (await post(PLANNED_CLEAN, "handover", confirmBody(printed, { note: "Hàng dễ vỡ" }))).data,
    );
    expect(done).toMatchObject({ status: "DISPATCHED", driverName: booked.driverName });
    expect(done.shipments.every((s) => s.status === "HANDED_OVER")).toBe(true);
    const row = beShipmentPageSchema
      .parse((await call("GET", SHIPMENTS, undefined, { search: done.shipments[0]?.code })).data)
      .items.find((s) => s.shipmentId === done.shipments[0]?.shipmentId);
    expect(row).toMatchObject({ status: "HANDED_OVER", loadCode: planned.code });
    // Xác nhận lại → 200 như cũ (version cũ cũng được)
    expect((await post(PLANNED_CLEAN, "handover", handoverBody(0))).status).toBe(200);
  });

  it("gỡ thùng đã quét (DELETE scans/{id}) chỉ còn cho chuyến cũ đang LOADING; xe mới → INVALID_LOAD_TRANSITION", async () => {
    expect(errorCode(await call("DELETE", `${LOADS}/${PLANNED_CLEAN}/scans/x`))).toBe(
      "INVALID_LOAD_TRANSITION",
    );
  });

  it("xe huỷ sau khi đã đặt: carrierBookingToCancel; trạng thái kiểm trước version; xe đã đi xác nhận lại vẫn 200", async () => {
    const cancelled = await readLoad(CANCELLED_BOOKED);
    expect(cancelled).toMatchObject({ status: "CANCELLED", carrierBookingToCancel: true });
    expect(cancelled.cancelReason).toBeDefined();
    // BE `handOverVehicle`: trạng thái kiểm trước `version` — xe đã huỷ luôn INVALID_LOAD_TRANSITION
    for (const version of [cancelled.version - 1, cancelled.version]) {
      expect(errorCode(await post(CANCELLED_BOOKED, "handover", handoverBody(version)))).toBe(
        "INVALID_LOAD_TRANSITION",
      );
    }
    // Xe chưa phân (PLANNED) không bàn giao được (BR-23)
    expect(errorCode(await post(PLANNED_CLEAN, "handover", handoverBody(2)))).toBe(
      "LOAD_NOT_ASSIGNED",
    );
    const left = await readLoad(DISPATCHED);
    expect(left.status).toBe("DISPATCHED");
    expect((await post(DISPATCHED, "handover", handoverBody(0))).status).toBe(200);
  });
});

describe("mock nhập thay mốc hành trình — POST loads/{id}/tracking-milestones (hợp đồng P4, GT-16)", () => {
  const MILESTONES = "tracking-milestones";
  const NOTE = "Tài xế gọi báo — app mất sóng";
  const record = async (body: Record<string, unknown>) => {
    const { version } = await readLoad(DISPATCHED);
    return post(DISPATCHED, MILESTONES, { note: NOTE, version, ...body });
  };
  /** Lô của chuyến DISPATCHED còn chờ kết quả (seed: một lô HANDED_OVER, một lô giao thất bại). */
  const handedOver = async () =>
    (await readLoad(DISPATCHED)).shipments.find((s) => s.status === "HANDED_OVER");

  it("chuyến seed giữ mốc cũ chỉ đọc (đã lấy hàng, giờ bên vận chuyển báo)", async () => {
    const [legacy] = (await readLoad(DISPATCHED)).trackingMilestones ?? [];
    expect(legacy).toMatchObject({ milestone: "PICKED_UP", enteredOnBehalf: false });
    expect(legacy?.carrierReportedAt).toBeDefined();
  });

  it("chỉ chuyến đang giao: chưa phân / đã phân / đang xếp / đã huỷ → 409 TRACKING_MILESTONE_LOAD_NOT_DISPATCHED", async () => {
    for (const id of [PLANNED_CLEAN, ASSIGNED_UNPRINTED, LOADING, CANCELLED_BOOKED]) {
      const { version } = await readLoad(id);
      const refused = await post(id, MILESTONES, { milestone: "DEPARTED", note: NOTE, version });
      expect(refused.status, id).toBe(409);
      expect(errorCode(refused)).toBe("TRACKING_MILESTONE_LOAD_NOT_DISPATCHED");
    }
  });

  it("400 khi mốc cũ / mốc lạ, thiếu lý do, ARRIVED thiếu lô", async () => {
    const check = async (body: Record<string, unknown>, field: string) => {
      const refused = await record(body);
      expect(refused.status, JSON.stringify(body)).toBe(400);
      expect(errorBody(refused).fieldErrors?.[0]?.field).toBe(field);
    };
    await check({ milestone: "PICKED_UP" }, "milestone");
    await check({ milestone: "IN_TRANSIT" }, "milestone");
    await check({ milestone: "DEPARTED", note: "  " }, "note");
    await check({ milestone: "ARRIVED" }, "shipmentId");
    expect((await readLoad(DISPATCHED)).trackingMilestones).toHaveLength(1);
  });

  it("ARRIVED / RETURNED trước Rời kho → 409 TRIP_NOT_DEPARTED; version cũ → 409 OPTIMISTIC_LOCK", async () => {
    const shipment = await handedOver();
    expect(
      errorCode(await record({ milestone: "ARRIVED", shipmentId: shipment?.shipmentId })),
    ).toBe("TRIP_NOT_DEPARTED");
    expect(errorCode(await record({ milestone: "RETURNED" }))).toBe("TRIP_NOT_DEPARTED");
    expect(errorCode(await record({ milestone: "DEPARTED", version: 0 }))).toBe("OPTIMISTIC_LOCK");
  });

  it("Rời kho → Đã tới nơi một lần mỗi lô; ghi nhập thay + lý do + người ghi; lô không thuộc chuyến / đã có kết quả bị từ chối", async () => {
    const departed = beLoadSchema.parse((await record({ milestone: "DEPARTED" })).data);
    expect(departed.trackingMilestones?.at(-1)).toMatchObject({
      milestone: "DEPARTED",
      enteredOnBehalf: true,
      note: NOTE,
    });
    expect(departed.trackingMilestones?.at(-1)?.recordedByName).toBeDefined();
    expect(errorCode(await record({ milestone: "DEPARTED" }))).toBe(
      "TRACKING_MILESTONE_ALREADY_RECORDED",
    );
    const shipment = await handedOver();
    const arrived = beLoadSchema.parse(
      (await record({ milestone: "ARRIVED", shipmentId: shipment?.shipmentId })).data,
    );
    expect(arrived.trackingMilestones?.at(-1)).toMatchObject({
      milestone: "ARRIVED",
      shipmentCode: shipment?.code,
    });
    expect(
      errorCode(await record({ milestone: "ARRIVED", shipmentId: shipment?.shipmentId })),
    ).toBe("TRACKING_MILESTONE_ALREADY_RECORDED");
    expect(errorCode(await record({ milestone: "ARRIVED", shipmentId: "shp-other" }))).toBe(
      "SHIPMENT_NOT_ON_TRIP",
    );
    const failed = arrived.shipments.find((s) => s.status === "DELIVERY_FAILED");
    expect(errorCode(await record({ milestone: "ARRIVED", shipmentId: failed?.shipmentId }))).toBe(
      "SHIPMENT_ALREADY_SETTLED",
    );
  });

  it("Về kho khi còn lô HANDED_OVER → 409 TRIP_SHIPMENTS_PENDING kèm details.shipmentCodes; đủ kết quả → COMPLETED", async () => {
    await record({ milestone: "DEPARTED" });
    const pending = (await readLoad(DISPATCHED)).shipments.filter(
      (s) => s.status === "HANDED_OVER",
    );
    expect(pending.length).toBeGreaterThan(0);
    const refused = await record({ milestone: "RETURNED" });
    expect(errorCode(refused)).toBe("TRIP_SHIPMENTS_PENDING");
    const details = (refused.data as { details?: { shipmentCodes?: string[] } }).details;
    expect(details?.shipmentCodes).toEqual(pending.map((s) => s.code));
    const state = await getDispatchState();
    for (const s of pending) {
      const settled = state.shipments.get(s.shipmentId);
      if (settled) settled.status = "DELIVERED";
    }
    const done = beLoadSchema.parse((await record({ milestone: "RETURNED" })).data);
    expect(done).toMatchObject({ status: "COMPLETED", completedOnBehalf: true });
    expect(done.completedAt).toBeDefined();
    expect(errorCode(await record({ milestone: "RETURNED" }))).toBe(
      "TRACKING_MILESTONE_LOAD_NOT_DISPATCHED",
    );
  });

  it("cần fulfillment-tracking-milestones:UPDATE: điều phối / nhân viên kho chỉ có dispatch → 403; có mã thì qua", async () => {
    for (const grants of [WAREHOUSE_STAFF, ORDER_COORDINATOR, []]) {
      actAs(grants);
      expect((await record({ milestone: "DEPARTED" })).status).toBe(403);
    }
    actAs([FULFILLMENT_TRACKING_MILESTONE_PERMISSIONS.update]);
    expect((await record({ milestone: "DEPARTED" })).status).toBe(200);
  });
});

describe("mock cảnh báo bàn giao — GET chuyến đã phân xe (WF4-A7-WARN)", () => {
  it("xe có đơn còn đợt thanh toán chưa thu: handoverWarnings trong GET của chuyến ASSIGNED, tính lại mỗi lần đọc", async () => {
    const load = await readLoad(ASSIGNED_UNPRINTED);
    expect(load.status).toBe("ASSIGNED");
    expect(load.handoverWarnings).toHaveLength(1);
    expect(load.handoverWarnings?.[0]).toMatchObject({
      reasonCode: "ORDER_BALANCE_NOT_PAID",
      amountDue: 15_000_000,
      currency: "VND",
      deliveryBatchSeq: 1,
    });
    expect((await readLoad(ASSIGNED_UNPRINTED)).handoverWarnings).toEqual(load.handoverWarnings);
  });

  it("bắt đầu xếp đã bỏ: không còn route loading-start", () => {
    expect(resolveMockRoute("POST", `${LOADS}/${ASSIGNED_UNPRINTED}/loading-start`)).toBeNull();
  });
});

describe("mock bàn giao — mã lỗi theo thứ tự BE", () => {
  it("OPTIMISTIC_LOCK → chưa in → chưa tick đủ → LOAD_HANDOVER_BLOCKED (details.orders) → đủ điều kiện (chuyến cũ còn LOADING)", async () => {
    const state = await getDispatchState();
    const loading = await readLoad(LOADING);
    expect(errorCode(await post(LOADING, "handover", handoverBody(loading.version - 1)))).toBe(
      "OPTIMISTIC_LOCK",
    );
    expect(errorCode(await post(LOADING, "handover", handoverBody(loading.version)))).toBe(
      "LOAD_DOCUMENTS_NOT_PRINTED",
    );
    const printed = await printPackOf(LOADING);
    const partial = await post(
      LOADING,
      "handover",
      confirmBody(printed, { confirmedDocuments: [] }),
    );
    expect(errorCode(partial)).toBe("LOAD_DOCUMENTS_NOT_CONFIRMED");

    const blocked = await post(LOADING, "handover", confirmBody(printed));
    expect(blocked.status).toBe(409);
    expect(errorCode(blocked)).toBe("LOAD_HANDOVER_BLOCKED");
    const orders = errorBody(blocked).details?.orders ?? [];
    expect(orders).toHaveLength(1);
    // amountDue là chuỗi trong details (BE BigDecimal), khác số trong handoverWarnings
    expect(orders[0]).toMatchObject({
      reasonCode: "ORDER_BALANCE_NOT_PAID",
      amountDue: "15000000",
      currency: "VND",
      deliveryBatchSeq: 1,
    });
    expect(orders[0]?.orderNumber).toEqual(expect.any(String));

    // Xử lý đơn bị chặn rồi mới bàn giao được
    for (const shipment of state.shipments.values()) shipment.block = null;
    const current = await readLoad(LOADING);
    expect(
      beLoadSchema.parse((await post(LOADING, "handover", confirmBody(current))).data).status,
    ).toBe("DISPATCHED");
  });

  it("chuyến cũ về PLANNED: phân xe lại rồi in và bàn giao được; mã vận đơn cũ chỉ còn đọc", async () => {
    await assignFree(PLANNED_LEGACY);
    const printed = await printPackOf(PLANNED_LEGACY);
    const done = beLoadSchema.parse(
      (await post(PLANNED_LEGACY, "handover", confirmBody(printed))).data,
    );
    expect(done.status).toBe("DISPATCHED");
    expect(done.waybillNo).toMatch(TRIP_CODE);
  });
});

describe("mock dỡ thùng của đơn đã huỷ", () => {
  it("dỡ sai thùng → PACKAGE_NOT_IN_LOAD, không có nhãn → 404; dỡ đúng bằng nhãn viết thường; dỡ lại → PACKAGE_NOT_IN_LOAD", async () => {
    const [pending] = (await readLoad(LOADING)).pendingUnloads ?? [];
    expect(pending?.labelCode).toBeDefined();
    const other = (await readLoad(LOADING)).shipments[0]?.packages[0];
    expect(errorCode(await post(LOADING, "unloads", { packageCode: other?.labelCode }))).toBe(
      "PACKAGE_NOT_IN_LOAD",
    );
    expect(errorCode(await post(LOADING, "unloads", { packageCode: "NOPE-1" }))).toBe(
      "PACKAGE_NOT_FOUND",
    );
    expect(errorCode(await post(LOADING, "unloads", {}))).toBe("VALIDATION_FAILED");
    const unloaded = beLoadSchema.parse(
      (await post(LOADING, "unloads", { packageCode: pending?.labelCode.toLowerCase() })).data,
    );
    expect(unloaded.pendingUnloads).toEqual([]);
    expect(errorCode(await post(LOADING, "unloads", { packageCode: pending?.labelCode }))).toBe(
      "PACKAGE_NOT_IN_LOAD",
    );
  });
});

describe("mock huỷ có kiểm soát một xe (SCRUM-474 UNLOAD-DESIGN)", () => {
  const cancelBody = { reasonCode: "XE_HONG", note: "Gãy trục sau" };
  const scannedLabels = async (id: string) =>
    (await readLoad(id)).shipments.flatMap((s) => s.packages).filter((p) => p.loaded);

  it("xe đang xếp huỷ ngay kèm mã + ghi chú; thùng đã quét bị khoá (pendingUnloads); chuyến thay thế PLANNED cùng kế hoạch / xe / thùng", async () => {
    const before = await readLoad(LOADING);
    const onBoard = (await scannedLabels(LOADING)).map((p) => p.labelCode);
    const result = beControlledCancelSchema.parse(
      (await post(LOADING, "controlled-cancellation", cancelBody)).data,
    );
    expect(result.cancelled).toMatchObject({
      loadId: LOADING,
      status: "CANCELLED",
      cancelReasonCode: "XE_HONG",
      cancelReason: "Gãy trục sau",
      carrierBookingToCancel: true,
    });
    // Mọi kiện đã lên xe (và kiện của đơn đã huỷ đang chờ dỡ) bị khoá tới khi quét dỡ
    const pending = result.cancelled.pendingUnloads ?? [];
    expect(pending.map((u) => u.labelCode)).toEqual(
      expect.arrayContaining([
        ...onBoard,
        ...(before.pendingUnloads ?? []).map((u) => u.labelCode),
      ]),
    );
    expect(pending.filter((u) => u.reasonCode === "XE_HONG").length).toBe(onBoard.length);
    expect(result.replacement).toMatchObject({
      status: "PLANNED",
      loadPlanId: before.loadPlanId,
      vehicleSeq: before.vehicleSeq,
    });
    expect(result.replacement?.loadedPackageCount).toBe(0);
    // Chuyến thay thế không thừa hưởng mã vận đơn / thông tin đặt xe của xe cũ
    expect(result.replacement?.waybillNo).toBeUndefined();
    expect(result.replacement?.bookingNote).toBeUndefined();
    expect(result.cancelled.replacementLoadId).toBe(result.replacement?.loadId);
    expect(result.replacement?.shipments.map((s) => s.code)).toEqual(
      before.shipments.map((s) => s.code),
    );
    expect((await readLoad(LOADING)).status).toBe("CANCELLED");
    expect((await readLoad(result.replacement?.loadId ?? "")).status).toBe("PLANNED");
    // Gọi lại → trả như cũ, không tạo thêm chuyến thay thế
    const again = beControlledCancelSchema.parse(
      (await post(LOADING, "controlled-cancellation", cancelBody)).data,
    );
    expect(again.replacement?.loadId).toBe(result.replacement?.loadId);
  });

  it("quét dỡ trên xe đã huỷ: từng thùng; xác nhận không quét theo packageId; sau thùng cuối chuyến giữ nguyên lý do huỷ", async () => {
    const result = beControlledCancelSchema.parse(
      (await post(LOADING, "controlled-cancellation", cancelBody)).data,
    );
    const pending = result.cancelled.pendingUnloads ?? [];
    expect(pending.length).toBeGreaterThan(1);
    const [first, ...rest] = pending;
    const scanned = beLoadSchema.parse(
      (await post(LOADING, "unloads", { packageCode: first?.labelCode })).data,
    );
    expect(scanned.pendingUnloads).toHaveLength(pending.length - 1);
    let latest = scanned;
    for (const item of rest) {
      latest = beLoadSchema.parse(
        (await post(LOADING, "unload-overrides", { packageId: item.packageId, note: "Nhãn hỏng" }))
          .data,
      );
    }
    expect(latest.pendingUnloads).toEqual([]);
    expect(latest).toMatchObject({
      status: "CANCELLED",
      cancelReasonCode: "XE_HONG",
      cancelReason: "Gãy trục sau",
    });
    expect(
      errorCode(await post(LOADING, "unload-overrides", { packageId: first?.packageId })),
    ).toBe("PACKAGE_NOT_IN_LOAD");
    expect(errorCode(await post(LOADING, "unload-overrides", {}))).toBe("VALIDATION_FAILED");
  });

  it("đúng luật BE: cần mã lý do (một trong bốn) và ghi chú; chỉ xe đang xếp (INVALID_LOAD_TRANSITION)", async () => {
    for (const bad of [
      { note: "x" },
      { reasonCode: "BROKEN", note: "x" },
      { reasonCode: "KHAC" },
      { reasonCode: "KHAC", note: "  " },
    ]) {
      expect(errorCode(await post(LOADING, "controlled-cancellation", bad))).toBe(
        "VALIDATION_FAILED",
      );
    }
    for (const id of [ASSIGNED_UNPRINTED, PLANNED_CLEAN, DISPATCHED, CANCELLED_BOOKED]) {
      expect(errorCode(await post(id, "controlled-cancellation", cancelBody))).toBe(
        "INVALID_LOAD_TRANSITION",
      );
    }
    expect(errorCode(await post("LD-NOPE", "controlled-cancellation", cancelBody))).toBe(
      "LOAD_NOT_FOUND",
    );
    // Mỗi mã lý do trong bộ bốn đều được nhận (xe chỉ huỷ một lần, các lần sau trả như cũ)
    for (const reasonCode of ["XE_HONG", "SAI_XE", "KIEN_KHONG_VUA", "KHAC"]) {
      expect(
        (await post(LOADING, "controlled-cancellation", { reasonCode, note: "x" })).status,
      ).toBe(200);
    }
    expect((await readLoad(LOADING)).cancelReasonCode).toBe("XE_HONG");
  });
});

describe("mock bỏ xe chưa xếp khỏi kế hoạch (SCRUM-474 UNLOAD-DROP)", () => {
  const dropBody = { reasonCode: "KHAC", note: "Không còn xe nào để chở" };

  /** Hai xe còn lại của kế hoạch 1 (đang xếp, đã đặt) đã rời kho: chỉ còn xe số 3 chưa xếp. */
  async function otherVehiclesLeft() {
    const state = await getDispatchState();
    for (const id of [LOADING, ASSIGNED_UNPRINTED]) {
      const other = state.loads.get(id);
      if (other) other.status = "DISPATCHED";
    }
  }

  it("đúng luật BE: cần mã lý do + ghi chú (400); còn xe khác chưa đi → 409 LOAD_PLAN_OTHER_VEHICLES_NOT_LEFT; xe đã đặt / đã đi → INVALID_LOAD_TRANSITION", async () => {
    for (const bad of [
      { note: "x" },
      { reasonCode: "BROKEN", note: "x" },
      { reasonCode: "KHAC" },
      { reasonCode: "KHAC", note: "  " },
    ]) {
      expect(errorCode(await post(PLANNED_CLEAN, "plan-removal", bad))).toBe("VALIDATION_FAILED");
    }
    // Xe số 1 còn đang xếp, xe số 2 mới đặt: chưa bỏ xe số 3 được
    expect(errorCode(await post(PLANNED_CLEAN, "plan-removal", dropBody))).toBe(
      "LOAD_PLAN_OTHER_VEHICLES_NOT_LEFT",
    );
    for (const id of [ASSIGNED_UNPRINTED, LOADING, DISPATCHED]) {
      expect(errorCode(await post(id, "plan-removal", dropBody))).toBe("INVALID_LOAD_TRANSITION");
    }
    expect(errorCode(await post("LD-NOPE", "plan-removal", dropBody))).toBe("LOAD_NOT_FOUND");
    expect((await readLoad(PLANNED_CLEAN)).status).toBe("PLANNED");
  });

  it("mọi xe khác đã đi: xe PLANNED huỷ ngay kèm mã + ghi chú, bỏ khỏi biên bản, không thùng nào bị khoá; làm lại → trả như cũ", async () => {
    await otherVehiclesLeft();
    const dropped = beLoadSchema.parse((await post(PLANNED_CLEAN, "plan-removal", dropBody)).data);
    expect(dropped).toMatchObject({
      loadId: PLANNED_CLEAN,
      status: "CANCELLED",
      cancelReasonCode: "KHAC",
      cancelReason: "Không còn xe nào để chở",
    });
    expect(dropped.shipments).toEqual([]);
    expect(dropped.pendingUnloads ?? []).toEqual([]);
    const again = beLoadSchema.parse((await post(PLANNED_CLEAN, "plan-removal", dropBody)).data);
    expect(again).toMatchObject({ status: "CANCELLED", cancelReasonCode: "KHAC" });
    expect(again.version).toBe(dropped.version);
  });

  it("kế hoạch thứ hai: xe duy nhất còn lại đã đi nên xe chưa xếp bỏ được ngay", async () => {
    const dropped = beLoadSchema.parse((await post(PLANNED_LEGACY, "plan-removal", dropBody)).data);
    expect(dropped.status).toBe("CANCELLED");
  });
});

describe("mock nhập thay kết quả giao (hợp đồng P5, GT-16)", () => {
  async function handedOver() {
    const rows = beShipmentPageSchema.parse(
      (await call("GET", SHIPMENTS, undefined, { size: "200", status: "HANDED_OVER" })).data,
    ).items;
    const row = rows.find((s) => s.loadCode === DISPATCHED);
    if (!row) throw new Error("Seed không có lô đã bàn giao trên chuyến đang giao");
    return row;
  }
  const record = (id: string, body: Record<string, unknown>) =>
    call("POST", `${SHIPMENTS}/${id}/delivery-outcome`, {
      onBehalfNote: "App tài xế hỏng",
      ...body,
    });
  const cartonsOf = async (id: string) =>
    beShipmentCartonListSchema.parse((await call("GET", `${SHIPMENTS}/${id}/cartons`)).data);

  it("thiếu APPROVE / chỉ nhân viên kho → 403; thân cũ (outcome) → 400; lý do cũ → DELIVERY_REASON_RETIRED", async () => {
    const { shipmentId: id } = await handedOver();
    actAs(WAREHOUSE_STAFF);
    expect((await record(id, { result: "DELIVERED" })).status).toBe(403);
    actAs(WAREHOUSE_MANAGER);
    expect((await record(id, { result: "DELIVERED" })).status).toBe(403);
    actAs([...ORDER_COORDINATOR, ...READ_SHIPMENTS]);
    expect(errorCode(await record(id, { outcome: "DELIVERED" }))).toBe("VALIDATION_FAILED");
    expect(errorCode(await record(id, { result: "FAILED", failureReason: "LOST" }))).toBe(
      "DELIVERY_REASON_RETIRED",
    );
    expect(errorCode(await record(id, { result: "DELIVERED", onBehalfNote: " " }))).toBe(
      "VALIDATION_FAILED",
    );
    expect(errorCode(await record(id, { result: "DELIVERED", podUploadIds: ["x"] }))).toBe(
      "DELIVERY_FILES_INVALID",
    );
  });

  it("đã giao: POD → DELIVERED + deliveryRecord nhập thay; ghi lần hai → 409 SHIPMENT_ALREADY_SETTLED", async () => {
    const { shipmentId: id } = await handedOver();
    actAs([...ORDER_COORDINATOR, ...READ_SHIPMENTS]);
    const done = beShipmentSchema.parse((await mockDeliverOnBehalf(call, id)).data);
    expect(done.shipment.status).toBe("DELIVERED");
    expect(done.deliveryRecord).toMatchObject({ result: "DELIVERED", enteredOnBehalf: true });
    expect(done.deliveryRecord?.podFiles).toHaveLength(1);
    expect(errorCode(await mockDeliverOnBehalf(call, id))).toBe("SHIPMENT_ALREADY_SETTLED");
  });

  it("có ngoại lệ: đủ thùng, thùng thiếu cần sự cố (BR-53) → DELIVERED_WITH_EXCEPTIONS, sự cố lên chuyến", async () => {
    const { shipmentId: id } = await handedOver();
    // Seed chỉ có lô một thùng: thêm một thùng để có cả thùng nhận lẫn thùng thiếu
    const seeded = (await getDispatchState()).shipments.get(id);
    const [parcel] = seeded?.parcels ?? [];
    if (!seeded || !parcel) throw new Error("Seed thiếu lô");
    seeded.parcels.push({ ...parcel, packageId: "pkg-extra", labelCode: "PKG-EXTRA" });
    actAs([...ORDER_COORDINATOR, ...READ_SHIPMENTS]);
    const cartons = await cartonsOf(id);
    expect(cartons).toHaveLength(2);
    const [first, ...rest] = cartons;
    const base = {
      result: "DELIVERED_WITH_EXCEPTIONS",
      podUploadIds: await mockEvidence(call, id, "outcome", "POD"),
      cartons: [
        { packageId: first?.packageId, outcome: "MISSING" },
        ...rest.map((c) => ({ packageId: c.packageId, outcome: "RECEIVED" })),
      ],
    };
    expect(errorCode(await record(id, { ...base, cartons: base.cartons.slice(1) }))).toBe(
      "DELIVERY_CARTONS_INCOMPLETE",
    );
    const noIncident = errorBody(await record(id, base)) as {
      errorCode?: string;
      details?: unknown;
    };
    expect(noIncident.errorCode).toBe("DELIVERY_INCIDENT_REQUIRED");
    expect(noIncident.details).toEqual({ packageIds: [first?.packageId] });
    const incident = { type: "LOST", cause: "Rơi trên đường", packageIds: [first?.packageId] };
    const done = beShipmentSchema.parse(
      (await record(id, { ...base, incidents: [incident] })).data,
    );
    expect(done.shipment.status).toBe("DELIVERED_WITH_EXCEPTIONS");
    expect(done.deliveryRecord).toMatchObject({ missingCartons: 1, receivedCartons: rest.length });
    expect((await readLoad(DISPATCHED)).incidents).toHaveLength(1);
  });

  it("sự cố rời trên chuyến (fulfillment-tracking-milestones:UPDATE): thùng của chuyến, đúng version", async () => {
    const load = await readLoad(DISPATCHED);
    const packageId = load.shipments[0]?.packages[0]?.packageId;
    const body = {
      type: "DAMAGED",
      cause: "Ướt do mưa",
      packageIds: [packageId],
      version: load.version,
    };
    actAs(ORDER_COORDINATOR);
    expect((await post(DISPATCHED, "incidents", body)).status).toBe(403);
    actAs(WAREHOUSE_MANAGER);
    expect(errorCode(await post(DISPATCHED, "incidents", { ...body, packageIds: ["x"] }))).toBe(
      "VALIDATION_FAILED",
    );
    expect(errorCode(await post(DISPATCHED, "incidents", { ...body, version: 0 }))).toBe(
      "OPTIMISTIC_LOCK",
    );
    const saved = beLoadSchema.parse((await post(DISPATCHED, "incidents", body)).data);
    expect(saved.incidents).toMatchObject([{ type: "DAMAGED", enteredByManager: true }]);
    expect(errorCode(await post(PLANNED_CLEAN, "incidents", body))).toBe("TRIP_NOT_DEPARTED");
  });
});

describe("mock mã quyền BE — mỗi route một mã", () => {
  const dispatchRoutes: [string, string, unknown][] = [
    ["GET", `${LOADS}/${PLANNED_CLEAN}/assignment-options`, undefined],
    [
      "POST",
      `${LOADS}/${PLANNED_CLEAN}/assignment`,
      { vehicleId: "v", driverUserId: "d", version: 2 },
    ],
    ["POST", `${LOADS}/${ASSIGNED_UNPRINTED}/unassignment`, { reason: "x", version: 2 }],
    ["POST", `${LOADS}/${PLANNED_CLEAN}/document-pack`, undefined],
    ["POST", `${LOADS}/${PLANNED_CLEAN}/scans`, { packageCode: "PKG-1" }],
    ["DELETE", `${LOADS}/${PLANNED_CLEAN}/scans/x`, undefined],
    ["POST", `${LOADS}/${PLANNED_CLEAN}/handover`, handoverBody(2)],
    ["POST", `${LOADS}/${PLANNED_CLEAN}/unloads`, { packageCode: "PKG-1" }],
  ];

  it("fulfillment-dispatch:UPDATE: điều phối đơn / người chỉ xem / chỉ có quyền huỷ có kiểm soát → 403 mọi route phân xe, in, bàn giao", async () => {
    for (const grants of [ORDER_COORDINATOR, [], [CONTROLLED]]) {
      actAs(grants);
      for (const [method, url, data] of dispatchRoutes) {
        expect((await call(method, url, data)).status, `${method} ${url}`).toBe(403);
      }
    }
    expect((await readLoad(PLANNED_CLEAN)).status).toBe("PLANNED");
    // Có quyền thì qua cổng (có thể bị luật nghiệp vụ từ chối nhưng không phải 403)
    actAs([DISPATCH]);
    for (const [method, url, data] of dispatchRoutes) {
      expect((await call(method, url, data)).status, `${method} ${url}`).not.toBe(403);
    }
  });

  it("fulfillment-controlled-cancellations:UPDATE: nhân viên kho / điều phối → 403 ba route; chỉ cần mã này, không cần dispatch", async () => {
    const routes: [string, unknown][] = [
      ["controlled-cancellation", { reasonCode: "XE_HONG", note: "x" }],
      ["plan-removal", { reasonCode: "KHAC", note: "x" }],
      ["unload-overrides", { packageId: "pkg-x" }],
    ];
    for (const grants of [WAREHOUSE_STAFF, ORDER_COORDINATOR, []]) {
      actAs(grants);
      for (const [path, data] of routes) {
        expect((await post(LOADING, path, data)).status, path).toBe(403);
      }
    }
    expect((await readLoad(LOADING)).status).toBe("LOADING");
    actAs([CONTROLLED]);
    for (const [path, data] of routes) {
      expect((await post(LOADING, path, data)).status, path).not.toBe(403);
    }
  });

  it("hợp đồng P2 bỏ đặt xe, huỷ đặt xe, nhập tài xế, nhập vận đơn, tải lên file vận đơn: không còn route", () => {
    for (const [method, url] of [
      ["POST", `${LOADS}/${PLANNED_CLEAN}/booking`],
      ["POST", `${LOADS}/${PLANNED_CLEAN}/booking-cancellation`],
      ["PUT", `${LOADS}/${PLANNED_CLEAN}/driver`],
      ["POST", `${LOADS}/${PLANNED_CLEAN}/waybill-files/uploads`],
      ["POST", `${LOADS}/${PLANNED_CLEAN}/waybill-files`],
      ["GET", "/fulfillment/waybill-imports/template"],
      ["POST", "/fulfillment/waybill-imports/preview"],
      ["POST", "/fulfillment/waybill-imports"],
    ] as const) {
      expect(resolveMockRoute(method, url), `${method} ${url}`).toBeNull();
    }
  });
});
