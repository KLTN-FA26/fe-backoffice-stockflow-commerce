/**
 * Mock routes — hồ sơ tài xế theo kho (docs 09 §2–§3, BR-48; kế hoạch giao hàng P1), theo hợp đồng BE `DriverController`
 * (`P1-api-contract.md`): đọc cần `fulfillment-drivers:READ`; danh sách tài khoản có thể gắn, gắn / sửa / Ngưng / chuyển
 * kho cần `:UPDATE`. Một tài khoản một hồ sơ (409 DRIVER_PROFILE_EXISTS), kho phải nằm trong kho Admin gán cho tài khoản
 * (DRIVER_WAREHOUSE_NOT_ASSIGNED), Ngưng cần lý do, cờ "lệch kho" tính lại mỗi lần đọc.
 *
 * Tài khoản Tài xế ở đây là dữ liệu riêng của mock này (màn Người dùng chạy qua BFF phía server, không đọc chung được).
 * Mock không mô phỏng giới hạn theo kho được gán của người gọi.
 */

import { DRIVER_LICENSE_CLASSES, DRIVER_PERMISSIONS, DRIVER_STATUSES } from "@/constants";

import { registerMockRoute } from "./mock-adapter";
import { fail, ok } from "./mock-route-utils";
import { currentActor, routeParam } from "./mock-routes-fulfillment-store";
import {
  BE_DEFAULT_PAGE_SIZE,
  bePage,
  parseJsonBody,
  readInt,
  readParams,
  readString,
} from "./mock-routes-purchase-orders-store";
import { driverTrip, onTrip } from "./mock-trip-holds";
import { getWarehouseStore } from "./mock-warehouse-store";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { MockResponseShape } from "./mock-route-utils";

type Status = (typeof DRIVER_STATUSES)[number];
interface MockDriverUser {
  userId: string;
  username: string;
  fullName: string;
  active: boolean;
  /** Kho System Admin gán cho tài khoản (`user_warehouse`). */
  warehouseIds: string[];
}
interface MockDriver {
  driverId: string;
  userId: string;
  warehouseId: string;
  licenseClass: string;
  phone: string;
  status: Status;
  note?: string;
  version: number;
  createdAt: string;
  lastModifiedAt?: string;
}
interface MockChange {
  changeId: string;
  driverId: string;
  kind: string;
  reason?: string;
  fromWarehouseId?: string;
  snapshot: MockDriver;
  at: string;
}

const PATH = "/fulfillment/drivers";
const users = new Map<string, MockDriverUser>();
let drivers: Map<string, MockDriver> | null = null;
const changes: MockChange[] = [];
let seq = 0;
const PHONE = /^\+?\d{8,15}$/;

/**
 * ASSUMPTION (demo P1, P2): mỗi kho 6 tài khoản Tài xế — 5 đã có hồ sơ (Đang làm, Ngưng, tài khoản bị khoá, thêm hai người
 * Đang làm để demo phân xe & tài xế của P2) và 1 chưa có (hiện ở "chọn tài khoản"); tài khoản đầu được gán thêm kho kế tiếp để
 * thử chuyển kho; hồ sơ thứ hai của kho đầu bị Admin gỡ kho để demo "Lệch kho".
 */
function store(): Map<string, MockDriver> {
  if (drivers) return drivers;
  const seeded = new Map<string, MockDriver>();
  drivers = seeded;
  const warehouses = [...getWarehouseStore().warehouses.values()];
  warehouses.forEach((w, wi) => {
    const next = warehouses[(wi + 1) % warehouses.length]?.id ?? w.id;
    for (let n = 1; n <= 6; n++) {
      const code = `${w.prefix}${String(n).padStart(2, "0")}`;
      const userId = `mock-driver-user-${wi}-${n}`;
      const mismatch = wi === 0 && n === 2;
      users.set(userId, {
        userId,
        username: `taixe.${code.toLowerCase()}`,
        fullName: `Tài xế ${w.prefix} ${String(n).padStart(2, "0")}`,
        active: n !== 3,
        warehouseIds: mismatch ? [next] : n === 1 ? [w.id, next] : [w.id],
      });
      if (n === 4) continue;
      const d: MockDriver = {
        driverId: `mock-driver-${wi}-${n}`,
        userId,
        warehouseId: w.id,
        licenseClass: DRIVER_LICENSE_CLASSES[n % DRIVER_LICENSE_CLASSES.length] ?? "C",
        phone: `09${String(10_000_000 + wi * 100 + n)}`,
        status: n === 2 ? "INACTIVE" : "ACTIVE",
        version: 0,
        createdAt: "2026-12-11T08:00:00Z",
      };
      seeded.set(d.driverId, d);
    }
  });
  return seeded;
}

function view(d: MockDriver) {
  const u = users.get(d.userId);
  const w = getWarehouseStore().warehouses.get(d.warehouseId);
  return {
    ...d,
    username: u?.username ?? "",
    fullName: u?.fullName,
    userActive: u?.active ?? false,
    warehouseCode: w?.prefix,
    warehouseName: w?.name,
    warehouseMismatch: !(u?.warehouseIds.includes(d.warehouseId) ?? false),
    assignedWarehouseIds: [...(u?.warehouseIds ?? [])],
  };
}

const log = (d: MockDriver, kind: string, extra: Partial<MockChange> = {}) =>
  changes.unshift({
    changeId: `mock-driver-change-${++seq}`,
    driverId: d.driverId,
    kind,
    snapshot: { ...d },
    at: new Date().toISOString(),
    ...extra,
  });

async function guarded(
  permission: PermissionCode,
  handle: () => MockResponseShape,
): Promise<MockResponseShape> {
  return (await currentActor()).can(permission)
    ? handle()
    : fail(403, "FORBIDDEN", "Access denied");
}

const invalid = (field: string, code = "INVALID") =>
  fail(400, "VALIDATION_FAILED", "Invalid driver", [{ field, message: code, code }]);
const notFound = () => fail(404, "DRIVER_NOT_FOUND", "Driver not found");
const textOf = (value: unknown) => readString(value).trim();

/** Ô sửa được (hạng bằng, điện thoại, ghi chú) — lỗi đầu tiên hoặc null. */
function profileProblem(body: Record<string, unknown>): MockResponseShape | null {
  if (!(DRIVER_LICENSE_CLASSES as readonly string[]).includes(textOf(body.licenseClass)))
    return invalid("licenseClass");
  if (!PHONE.test(textOf(body.phone))) return invalid("phone");
  if (textOf(body.note).length > 500) return invalid("note");
  return null;
}

/** Bản ghi đang mở theo `:id`, kiểm `version` (409 OPTIMISTIC_LOCK) rồi chạy `handle`. */
function withDriver(
  config: Parameters<typeof routeParam>[0],
  handle: (d: MockDriver, body: Record<string, unknown>) => MockResponseShape,
): MockResponseShape {
  const d = store().get(routeParam(config, "id"));
  if (!d) return notFound();
  const body = parseJsonBody(config.data);
  if (body.version !== d.version) return fail(409, "OPTIMISTIC_LOCK", "Changed meanwhile");
  return handle(d, body);
}

/** Hồ sơ tài xế của mock — ứng viên của form phân xe chuyến (hợp đồng P2 `assignment-options`). */
export function mockDriverProfiles() {
  return [...store().values()].map((d) => {
    const v = view(d);
    return {
      userId: d.userId,
      name: v.fullName ?? v.username,
      phone: d.phone,
      licenseClass: d.licenseClass,
      status: d.status,
      userActive: v.userActive,
      warehouseMismatch: v.warehouseMismatch,
    };
  });
}

const touch = (d: MockDriver, patch: Partial<MockDriver>) =>
  Object.assign(d, patch, { version: d.version + 1, lastModifiedAt: new Date().toISOString() });

export function registerDriverMockRoutes(): void {
  registerMockRoute("GET", PATH, (config) =>
    guarded(DRIVER_PERMISSIONS.read, () => {
      const p = readParams(config);
      const q = readString(p.search).trim().toLocaleLowerCase("vi").replace(/\s+/g, "");
      const rows = [...store().values()]
        .map(view)
        .filter((d) => !readString(p.warehouseId) || d.warehouseId === readString(p.warehouseId))
        .filter((d) => !readString(p.status) || d.status === readString(p.status))
        .filter((d) => !readString(p.licenseClass) || d.licenseClass === readString(p.licenseClass))
        .filter(
          (d) =>
            !q ||
            [d.fullName ?? "", d.username, d.phone].some((v) =>
              v.toLocaleLowerCase("vi").replace(/\s+/g, "").includes(q),
            ),
        );
      return ok(
        bePage(rows, Math.max(0, readInt(p.page, 0)), readInt(p.size, BE_DEFAULT_PAGE_SIZE)),
      );
    }),
  );
  registerMockRoute("GET", `${PATH}/candidates`, (config) =>
    guarded(DRIVER_PERMISSIONS.update, () => {
      const warehouseId = readString(readParams(config).warehouseId);
      if (!warehouseId) return invalid("warehouseId", "REQUIRED");
      store();
      const taken = new Set([...store().values()].map((d) => d.userId));
      return ok(
        [...users.values()]
          .filter((u) => u.active && u.warehouseIds.includes(warehouseId) && !taken.has(u.userId))
          .map(({ userId, username, fullName }) => ({ userId, username, fullName })),
      );
    }),
  );
  registerMockRoute("GET", `${PATH}/:id/changes`, (config) =>
    guarded(DRIVER_PERMISSIONS.read, () =>
      ok(
        changes
          .filter((c) => c.driverId === routeParam(config, "id"))
          .map((c) => ({
            ...view(c.snapshot),
            changeId: c.changeId,
            kind: c.kind,
            reason: c.reason,
            fromWarehouseId: c.fromWarehouseId,
            fromWarehouseCode: c.fromWarehouseId
              ? getWarehouseStore().warehouses.get(c.fromWarehouseId)?.prefix
              : undefined,
            changedBy: "mock",
            changedAt: c.at,
          })),
      ),
    ),
  );
  registerMockRoute("GET", `${PATH}/:id`, (config) =>
    guarded(DRIVER_PERMISSIONS.read, () => {
      const d = store().get(routeParam(config, "id"));
      return d ? ok(view(d)) : notFound();
    }),
  );
  registerMockRoute("POST", PATH, (config) =>
    guarded(DRIVER_PERMISSIONS.update, () => {
      const body = parseJsonBody(config.data);
      const warehouseId = textOf(body.warehouseId);
      store();
      const user = users.get(textOf(body.userId));
      if (!getWarehouseStore().warehouses.has(warehouseId))
        return fail(404, "WAREHOUSE_NOT_FOUND", "Warehouse not found");
      if (!user?.active) return fail(422, "DRIVER_USER_NOT_DRIVER", "Not an active driver");
      if (!user.warehouseIds.includes(warehouseId))
        return fail(422, "DRIVER_WAREHOUSE_NOT_ASSIGNED", "Warehouse not assigned");
      if ([...store().values()].some((d) => d.userId === user.userId))
        return fail(409, "DRIVER_PROFILE_EXISTS", "Profile exists");
      const problem = profileProblem(body);
      if (problem) return problem;
      const d: MockDriver = {
        driverId: `mock-driver-new-${++seq}`,
        userId: user.userId,
        warehouseId,
        licenseClass: textOf(body.licenseClass),
        phone: textOf(body.phone),
        status: "ACTIVE",
        note: textOf(body.note) || undefined,
        version: 0,
        createdAt: new Date().toISOString(),
      };
      store().set(d.driverId, d);
      log(d, "CREATED");
      return ok(view(d), 201);
    }),
  );
  registerMockRoute("PUT", `${PATH}/:id`, (config) =>
    guarded(DRIVER_PERMISSIONS.update, () =>
      withDriver(config, (d, body) => {
        const problem = profileProblem(body);
        if (problem) return problem;
        touch(d, {
          licenseClass: textOf(body.licenseClass),
          phone: textOf(body.phone),
          note: textOf(body.note) || undefined,
        });
        log(d, "UPDATED");
        return ok(view(d));
      }),
    ),
  );
  registerMockRoute("POST", `${PATH}/:id/status`, async (config) => {
    // Docs 09 BR-49: tài xế đang ở chuyến ASSIGNED / DISPATCHED không Ngưng được
    const trip = await driverTrip(store().get(routeParam(config, "id"))?.userId ?? "");
    return guarded(DRIVER_PERMISSIONS.update, () =>
      withDriver(config, (d, body) => {
        const status = textOf(body.status);
        const reason = textOf(body.reason);
        if (status !== "ACTIVE" && status !== "INACTIVE") return invalid("status");
        if (status === "INACTIVE" && !reason) return invalid("reason", "REQUIRED");
        if (status === "INACTIVE" && trip) return onTrip("DRIVER_ON_TRIP", trip);
        touch(d, { status });
        log(d, "STATUS", { reason: reason || undefined });
        return ok(view(d));
      }),
    );
  });
  registerMockRoute("POST", `${PATH}/:id/transfer`, async (config) => {
    const trip = await driverTrip(store().get(routeParam(config, "id"))?.userId ?? "");
    return guarded(DRIVER_PERMISSIONS.update, () =>
      withDriver(config, (d, body) => {
        if (trip) return onTrip("DRIVER_ON_TRIP", trip);
        const to = textOf(body.toWarehouseId);
        const reason = textOf(body.reason);
        if (to === d.warehouseId)
          return fail(422, "DRIVER_TRANSFER_SAME_WAREHOUSE", "Same warehouse");
        if (!getWarehouseStore().warehouses.has(to))
          return fail(404, "WAREHOUSE_NOT_FOUND", "Warehouse not found");
        if (!users.get(d.userId)?.warehouseIds.includes(to))
          return fail(422, "DRIVER_WAREHOUSE_NOT_ASSIGNED", "Warehouse not assigned");
        if (!reason) return invalid("reason", "REQUIRED");
        const from = d.warehouseId;
        touch(d, { warehouseId: to });
        log(d, "TRANSFERRED", { fromWarehouseId: from, reason });
        return ok(view(d));
      }),
    );
  });
}
