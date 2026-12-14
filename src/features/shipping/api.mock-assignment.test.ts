/**
 * Contract mock phân xe & tài xế (hợp đồng P2 `P2-api-contract.md`; docs 09 §4.2 bước 6, BR-37, BR-42, BR-49): chạy handler mock
 * thật rồi parse bằng schema FE. Ứng viên kèm thông tin bận, phân (lại), bỏ phân, lịch sử, mã lỗi đúng hợp đồng, và khoá chéo
 * với màn Xe / Tài xế (`VEHICLE_ON_TRIP` / `DRIVER_ON_TRIP` kèm mã chuyến).
 */

import { beforeEach, describe, expect, it } from "vitest";

import {
  DRIVER_PERMISSIONS,
  FULFILLMENT_DISPATCH_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
  VEHICLE_PERMISSIONS,
} from "@/constants";
import { resolveMockRoute } from "@/lib/api/mock-adapter";
import { resetDispatchMockStore } from "@/lib/api/mock-dispatch-store";
import { registerDispatchMockRoutes } from "@/lib/api/mock-routes-dispatch";
import { registerDriverMockRoutes } from "@/lib/api/mock-routes-drivers";
import { registerVehicleMockRoutes } from "@/lib/api/mock-routes-vehicles";
import { MOCK_USER_GRANTS } from "@/lib/api/mock-user-grants";
import { useAuthStore } from "@/lib/auth/auth-store";

import { assignmentOptionsSchema, loadAssignmentListSchema } from "./assignment-schemas";
import { beLoadSchema } from "./load-schemas";

import type { AxiosRequestConfig } from "axios";
import type { PermissionCode } from "@/lib/auth";
import type { AssignmentOptions, Load } from "./types";

registerDispatchMockRoutes();
registerVehicleMockRoutes();
registerDriverMockRoutes();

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

const LOADS = "/fulfillment/loads";
// Seed `mock-dispatch-ftl-store.ts`
const PLANNED = "LD-2026-F003";
const ASSIGNED = "LD-2026-F002";
const LOADING = "LD-2026-F001";
const DISPATCHED = "LD-2026-F006";
const MANAGER: PermissionCode[] = [
  FULFILLMENT_DISPATCH_PERMISSIONS.update,
  SHIPMENT_PERMISSIONS.read,
  VEHICLE_PERMISSIONS.read,
  VEHICLE_PERMISSIONS.update,
  DRIVER_PERMISSIONS.read,
  DRIVER_PERMISSIONS.update,
];

interface ErrorBody {
  errorCode?: string;
  fieldErrors?: { field: string }[];
  details?: { loadCode?: string; loadId?: string };
}
const errorBody = (res: { data: unknown }) => res.data as ErrorBody;
const errorCode = (res: { data: unknown }) => errorBody(res).errorCode;
const post = (id: string, path: string, data?: unknown) =>
  call("POST", `${LOADS}/${id}/${path}`, data);
const readLoad = async (id: string): Promise<Load> =>
  beLoadSchema.parse((await call("GET", `${LOADS}/${id}`)).data);
const optionsOf = async (id: string): Promise<AssignmentOptions> =>
  assignmentOptionsSchema.parse((await call("GET", `${LOADS}/${id}/assignment-options`)).data);

async function assign(id: string, vehicleId: string, driverUserId: string, note?: string) {
  const load = await readLoad(id);
  return post(id, "assignment", { vehicleId, driverUserId, note, version: load.version });
}

beforeEach(() => {
  resetDispatchMockStore();
  actAs(MANAGER);
});

describe("GET assignment-options (BR-42, BR-49)", () => {
  it("loại xe / thùng xe / tải trọng chỉ đọc; xe và tài xế của chuyến ASSIGNED khác hiện bận kèm mã chuyến", async () => {
    const holder = await readLoad(ASSIGNED);
    const options = await optionsOf(PLANNED);
    expect(options.vehicleType).toMatchObject({ typeCode: "TRUCK-1T25", boxLengthMm: 3100 });
    const busyVehicle = options.vehicles.find(
      (v) => v.vehicleId === holder.assignedVehicle?.vehicleId,
    );
    expect(busyVehicle).toMatchObject({ busyLoadId: ASSIGNED, busyLoadCode: holder.code });
    const busyDriver = options.drivers.find((d) => d.userId === holder.assignedDriver?.userId);
    expect(busyDriver?.busyLoadCode).toBe(holder.code);
    // Còn ít nhất một xe và một tài xế rảnh để phân
    expect(options.vehicles.some((v) => !v.busyLoadId)).toBe(true);
    expect(options.drivers.some((d) => !d.busyLoadId)).toBe(true);
    // Chính chuyến đang giữ: không tự thấy mình bận
    const own = await optionsOf(ASSIGNED);
    expect(own.vehicles.every((v) => !v.busyLoadId)).toBe(true);
  });
});

describe("POST assignment — phân / phân lại", () => {
  it("PLANNED → ASSIGNED: chụp biển số / tài xế / điện thoại lên chuyến (q2), ghi lịch sử, version tăng", async () => {
    const options = await optionsOf(PLANNED);
    const vehicle = options.vehicles.find((v) => !v.busyLoadId);
    const driver = options.drivers.find((d) => !d.busyLoadId);
    const before = await readLoad(PLANNED);
    const res = await assign(PLANNED, vehicle?.vehicleId ?? "", driver?.userId ?? "", "Đi sớm");
    expect(res.status).toBe(200);
    const load = beLoadSchema.parse(res.data);
    expect(load).toMatchObject({
      status: "ASSIGNED",
      vehiclePlate: vehicle?.plate,
      driverName: driver?.name,
      assignmentNote: "Đi sớm",
      assignedVehicle: { vehicleId: vehicle?.vehicleId, plate: vehicle?.plate },
      assignedDriver: { userId: driver?.userId },
    });
    expect(load.version).toBe(before.version + 1);
    const history = loadAssignmentListSchema.parse(
      (await call("GET", `${LOADS}/${PLANNED}/assignments`)).data,
    );
    expect(history[0]).toMatchObject({
      action: "ASSIGN",
      vehiclePlate: vehicle?.plate,
      note: "Đi sớm",
    });
  });

  it("xe / tài xế đang ở chuyến khác → 409 LOAD_VEHICLE_BUSY / LOAD_DRIVER_BUSY kèm `details.loadCode`", async () => {
    const holder = await readLoad(ASSIGNED);
    const options = await optionsOf(PLANNED);
    const freeVehicle = options.vehicles.find((v) => !v.busyLoadId)?.vehicleId ?? "";
    const freeDriver = options.drivers.find((d) => !d.busyLoadId)?.userId ?? "";
    const vehicleBusy = await assign(PLANNED, holder.assignedVehicle?.vehicleId ?? "", freeDriver);
    expect(errorCode(vehicleBusy)).toBe("LOAD_VEHICLE_BUSY");
    expect(errorBody(vehicleBusy).details?.loadCode).toBe(holder.code);
    const driverBusy = await assign(PLANNED, freeVehicle, holder.assignedDriver?.userId ?? "");
    expect(errorCode(driverBusy)).toBe("LOAD_DRIVER_BUSY");
    expect(errorBody(driverBusy).details?.loadCode).toBe(holder.code);
    expect((await readLoad(PLANNED)).status).toBe("PLANNED");
  });

  it("không hợp lệ → LOAD_VEHICLE_NOT_ELIGIBLE / LOAD_DRIVER_NOT_ELIGIBLE; thiếu ô → 400; version cũ → OPTIMISTIC_LOCK", async () => {
    const options = await optionsOf(PLANNED);
    const freeVehicle = options.vehicles.find((v) => !v.busyLoadId)?.vehicleId ?? "";
    const freeDriver = options.drivers.find((d) => !d.busyLoadId)?.userId ?? "";
    expect(errorCode(await assign(PLANNED, "veh-nope", freeDriver))).toBe(
      "LOAD_VEHICLE_NOT_ELIGIBLE",
    );
    expect(errorCode(await assign(PLANNED, freeVehicle, "drv-nope"))).toBe(
      "LOAD_DRIVER_NOT_ELIGIBLE",
    );
    const version = (await readLoad(PLANNED)).version;
    const missing = await post(PLANNED, "assignment", { driverUserId: freeDriver, version });
    expect(errorBody(missing).fieldErrors?.[0]?.field).toBe("vehicleId");
    expect(
      errorCode(
        await post(PLANNED, "assignment", {
          vehicleId: freeVehicle,
          driverUserId: freeDriver,
          version: version - 1,
        }),
      ),
    ).toBe("OPTIMISTIC_LOCK");
  });

  it("chuyến LOADING cũ / DISPATCHED → 409 INVALID_LOAD_TRANSITION", async () => {
    for (const id of [LOADING, DISPATCHED]) {
      expect(errorCode(await assign(id, "v", "d"))).toBe("INVALID_LOAD_TRANSITION");
    }
  });

  it("đổi tài xế sau khi in bộ chứng từ → bộ đã in thành 'đã đổi' (BR-37); giữ xe của chính chuyến được", async () => {
    expect((await post(ASSIGNED, "document-pack")).status).toBe(200);
    expect((await readLoad(ASSIGNED)).documentPack?.current).toBe(true);
    const holder = await readLoad(ASSIGNED);
    const freeDriver = (await optionsOf(ASSIGNED)).drivers.find(
      (d) => d.userId !== holder.assignedDriver?.userId && !d.busyLoadId,
    );
    const res = await assign(
      ASSIGNED,
      holder.assignedVehicle?.vehicleId ?? "",
      freeDriver?.userId ?? "",
    );
    expect(res.status).toBe(200);
    const after = await readLoad(ASSIGNED);
    expect(after.driverName).toBe(freeDriver?.name);
    expect(after.documentPack?.current).toBe(false);
    const history = loadAssignmentListSchema.parse(
      (await call("GET", `${LOADS}/${ASSIGNED}/assignments`)).data,
    );
    expect(history.map((h) => h.action)).toEqual(["ASSIGN", "ASSIGN"]);
  });
});

describe("POST unassignment — bỏ phân xe (BR-49)", () => {
  it("cần lý do; ASSIGNED → PLANNED, xe + tài xế rảnh lại; lịch sử có lý do; chuyến không ASSIGNED → INVALID_LOAD_TRANSITION", async () => {
    const holder = await readLoad(ASSIGNED);
    expect(
      errorCode(await post(ASSIGNED, "unassignment", { reason: " ", version: holder.version })),
    ).toBe("VALIDATION_FAILED");
    const res = await post(ASSIGNED, "unassignment", {
      reason: "Xe hỏng",
      version: holder.version,
    });
    const planned = beLoadSchema.parse(res.data);
    expect(planned.status).toBe("PLANNED");
    expect(planned.assignedVehicle).toBeUndefined();
    expect(planned.vehiclePlate).toBeUndefined();
    const options = await optionsOf(PLANNED);
    expect(
      options.vehicles.find((v) => v.vehicleId === holder.assignedVehicle?.vehicleId)?.busyLoadId,
    ).toBeUndefined();
    const history = loadAssignmentListSchema.parse(
      (await call("GET", `${LOADS}/${ASSIGNED}/assignments`)).data,
    );
    expect(history[0]).toMatchObject({ action: "UNASSIGN", reason: "Xe hỏng" });
    expect(
      errorCode(await post(PLANNED, "unassignment", { reason: "x", version: planned.version })),
    ).toBe("INVALID_LOAD_TRANSITION");
  });
});

describe("Khoá chéo với màn Xe / Tài xế (VEHICLE_ON_TRIP / DRIVER_ON_TRIP)", () => {
  it("xe đang ở chuyến ASSIGNED: bảo dưỡng / chuyển kho → 409 VEHICLE_ON_TRIP kèm mã chuyến; bỏ phân xe rồi đổi được", async () => {
    const holder = await readLoad(ASSIGNED);
    const vehicleId = holder.assignedVehicle?.vehicleId ?? "";
    const vehicle = (await call("GET", `/fulfillment/vehicles/${vehicleId}`)).data as {
      version: number;
    };
    const refused = await call("POST", `/fulfillment/vehicles/${vehicleId}/status`, {
      status: "MAINTENANCE",
      version: vehicle.version,
    });
    expect(errorCode(refused)).toBe("VEHICLE_ON_TRIP");
    expect(errorBody(refused).details?.loadCode).toBe(holder.code);
    await post(ASSIGNED, "unassignment", { reason: "Xe hỏng", version: holder.version });
    const done = await call("POST", `/fulfillment/vehicles/${vehicleId}/status`, {
      status: "MAINTENANCE",
      version: vehicle.version,
    });
    expect(done.status).toBe(200);
  });

  it("tài xế đang ở chuyến ASSIGNED: Ngưng → 409 DRIVER_ON_TRIP kèm mã chuyến", async () => {
    const holder = await readLoad(ASSIGNED);
    const page = (await call("GET", "/fulfillment/drivers", undefined, { size: "100" })).data as {
      items: { driverId: string; userId: string; version: number }[];
    };
    const profile = page.items.find((d) => d.userId === holder.assignedDriver?.userId);
    const refused = await call("POST", `/fulfillment/drivers/${profile?.driverId}/status`, {
      status: "INACTIVE",
      reason: "Nghỉ việc",
      version: profile?.version,
    });
    expect(errorCode(refused)).toBe("DRIVER_ON_TRIP");
    expect(errorBody(refused).details?.loadCode).toBe(holder.code);
  });
});
