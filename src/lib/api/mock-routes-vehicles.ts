/**
 * Mock routes — xe của công ty theo kho (docs 09 BR-48, XR-1), theo hợp đồng BE `VehicleController`: đọc cần
 * `fulfillment-vehicles:READ`, khai báo / sửa / đổi trạng thái / chuyển kho cần `:UPDATE`. Biển số duy nhất trên chữ
 * và số (409 VEHICLE_PLATE_TAKEN), container không là xe (VEHICLE_TYPE_NOT_FOR_FLEET), chuyển kho một bước kèm lý do.
 * Mock không mô phỏng giới hạn theo kho được gán.
 */

import { VEHICLE_PERMISSIONS, VEHICLE_STATUSES, VEHICLE_TYPE_KIND } from "@/constants";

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
import { onTrip, vehicleTrip } from "./mock-trip-holds";
import { getVehicleTypeStore } from "./mock-vehicle-type-store";
import { getWarehouseStore } from "./mock-warehouse-store";

import type { MockResponseShape } from "./mock-route-utils";

type Status = (typeof VEHICLE_STATUSES)[number];
interface MockVehicle {
  vehicleId: string;
  plate: string;
  vehicleTypeId: string;
  warehouseId: string;
  status: Status;
  note?: string;
  version: number;
  createdAt: string;
}
interface MockChange {
  changeId: string;
  vehicleId: string;
  kind: string;
  reason?: string;
  fromWarehouseId?: string;
  snapshot: MockVehicle;
  at: string;
}

const PATH = "/fulfillment/vehicles";
const key = (plate: string) => plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
let vehicles: Map<string, MockVehicle> | null = null;
const changes: MockChange[] = [];
let seq = 0;

function store(): Map<string, MockVehicle> {
  if (vehicles) return vehicles;
  vehicles = new Map();
  const trucks = [...getVehicleTypeStore().values()].filter(
    (t) => t.kind !== VEHICLE_TYPE_KIND.CONTAINER,
  );
  const statuses: Status[] = ["AVAILABLE", "AVAILABLE", "MAINTENANCE", "INACTIVE"];
  [...getWarehouseStore().warehouses.values()].forEach((w, wi) => {
    trucks.slice(0, 3).forEach((t, ti) => {
      statuses.forEach((status, n) => {
        const v: MockVehicle = {
          vehicleId: `mock-vehicle-${wi}-${ti}-${n}`,
          plate: `${51 + wi}C-${ti}${n}${wi}.0${n}`,
          vehicleTypeId: t.vehicleTypeId,
          warehouseId: w.id,
          status,
          version: 0,
          createdAt: "2026-12-10T08:00:00Z",
        };
        vehicles?.set(v.vehicleId, v);
      });
    });
  });
  return vehicles;
}

function view(v: MockVehicle) {
  const t = getVehicleTypeStore().get(v.vehicleTypeId);
  const w = getWarehouseStore().warehouses.get(v.warehouseId);
  return {
    ...v,
    vehicleTypeCode: t?.code,
    vehicleTypeName: t?.name,
    vehicleTypeKind: t?.kind,
    warehouseCode: w?.prefix,
    warehouseName: w?.name,
  };
}

/** Xe của danh mục mock — ứng viên của form phân xe chuyến (hợp đồng P2 `assignment-options`). */
export function mockFleetVehicles() {
  return [...store().values()].map((v) => ({
    vehicleId: v.vehicleId,
    plate: v.plate,
    status: v.status,
    warehouseId: v.warehouseId,
    vehicleTypeCode: getVehicleTypeStore().get(v.vehicleTypeId)?.code,
  }));
}

const log = (v: MockVehicle, kind: string, extra: Partial<MockChange> = {}) =>
  changes.unshift({
    changeId: `mock-change-${++seq}`,
    vehicleId: v.vehicleId,
    kind,
    snapshot: { ...v },
    at: new Date().toISOString(),
    ...extra,
  });

async function guarded(
  permission: string,
  handle: () => MockResponseShape,
): Promise<MockResponseShape> {
  return (await currentActor()).can(permission as typeof VEHICLE_PERMISSIONS.read)
    ? handle()
    : fail(403, "FORBIDDEN", "Access denied");
}

const invalid = (field: string, code: string) =>
  fail(400, "VALIDATION_FAILED", "Invalid vehicle", [{ field, message: code, code }]);
const notFound = () => fail(404, "VEHICLE_NOT_FOUND", "Vehicle not found");

function save(row: MockVehicle, body: Record<string, unknown>): MockResponseShape | null {
  const plate = readString(body.plate).trim().toUpperCase();
  if (key(plate).length < 5 || key(plate).length > 12)
    return invalid("plate", "VEHICLE_PLATE_INVALID");
  const type = getVehicleTypeStore().get(readString(body.vehicleTypeId));
  if (!type) return fail(404, "VEHICLE_TYPE_NOT_FOUND", "Vehicle type not found");
  if (type.kind === VEHICLE_TYPE_KIND.CONTAINER)
    return invalid("vehicleTypeId", "VEHICLE_TYPE_NOT_FOR_FLEET");
  if (
    [...store().values()].some((v) => v.vehicleId !== row.vehicleId && key(v.plate) === key(plate))
  )
    return fail(409, "VEHICLE_PLATE_TAKEN", "Plate taken");
  const status = (readString(body.status).toUpperCase() || row.status) as Status;
  Object.assign(row, {
    plate,
    vehicleTypeId: type.vehicleTypeId,
    status,
    note: readString(body.note) || undefined,
  });
  return null;
}

export function registerVehicleMockRoutes(): void {
  registerMockRoute("GET", PATH, (config) =>
    guarded(VEHICLE_PERMISSIONS.read, () => {
      const p = readParams(config);
      const q = key(readString(p.search));
      const rows = [...store().values()]
        .filter((v) => !readString(p.warehouseId) || v.warehouseId === readString(p.warehouseId))
        .filter(
          (v) => !readString(p.vehicleTypeId) || v.vehicleTypeId === readString(p.vehicleTypeId),
        )
        .filter((v) => !readString(p.status) || v.status === readString(p.status))
        .filter((v) => !q || key(v.plate).includes(q))
        .map(view);
      return ok(
        bePage(rows, Math.max(0, readInt(p.page, 0)), readInt(p.size, BE_DEFAULT_PAGE_SIZE)),
      );
    }),
  );
  registerMockRoute("GET", `${PATH}/fleet`, (config) =>
    guarded(VEHICLE_PERMISSIONS.read, () => {
      const only = readString(readParams(config).warehouseId);
      const rows = new Map<
        string,
        ReturnType<typeof view> & { available: number; maintenance: number; inactive: number }
      >();
      for (const v of store().values()) {
        if (only && v.warehouseId !== only) continue;
        const k = `${v.warehouseId}|${v.vehicleTypeId}`;
        const row = rows.get(k) ?? { ...view(v), available: 0, maintenance: 0, inactive: 0 };
        row[
          v.status === "AVAILABLE"
            ? "available"
            : v.status === "MAINTENANCE"
              ? "maintenance"
              : "inactive"
        ] += 1;
        rows.set(k, row);
      }
      return ok([...rows.values()]);
    }),
  );
  registerMockRoute("GET", `${PATH}/:id/changes`, (config) =>
    guarded(VEHICLE_PERMISSIONS.read, () =>
      ok(
        changes
          .filter((c) => c.vehicleId === routeParam(config, "id"))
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
    guarded(VEHICLE_PERMISSIONS.read, () => {
      const v = store().get(routeParam(config, "id"));
      return v ? ok(view(v)) : notFound();
    }),
  );
  registerMockRoute("POST", PATH, (config) =>
    guarded(VEHICLE_PERMISSIONS.update, () => {
      const body = parseJsonBody(config.data);
      const row: MockVehicle = {
        vehicleId: `mock-vehicle-new-${++seq}`,
        plate: "",
        vehicleTypeId: "",
        warehouseId: readString(body.warehouseId),
        status: "AVAILABLE",
        version: 0,
        createdAt: new Date().toISOString(),
      };
      if (!getWarehouseStore().warehouses.has(row.warehouseId))
        return fail(404, "WAREHOUSE_NOT_FOUND", "Warehouse not found");
      const problem = save(row, body);
      if (problem) return problem;
      store().set(row.vehicleId, row);
      log(row, "CREATED");
      return ok(view(row), 201);
    }),
  );
  registerMockRoute("PUT", `${PATH}/:id`, (config) =>
    guarded(VEHICLE_PERMISSIONS.update, () => {
      const v = store().get(routeParam(config, "id"));
      if (!v) return notFound();
      const body = parseJsonBody(config.data);
      if (body.version !== v.version) return fail(409, "OPTIMISTIC_LOCK", "Changed meanwhile");
      if (readString(body.warehouseId) && body.warehouseId !== v.warehouseId)
        return invalid("warehouseId", "VEHICLE_WAREHOUSE_BY_TRANSFER");
      const next = { ...v };
      const problem = save(next, body);
      if (problem) return problem;
      Object.assign(v, next, { version: v.version + 1 });
      log(v, "UPDATED");
      return ok(view(v));
    }),
  );
  registerMockRoute("POST", `${PATH}/:id/status`, async (config) => {
    // Docs 09 BR-49: xe đang ở chuyến ASSIGNED / DISPATCHED không Ngưng / Bảo dưỡng được
    const trip = await vehicleTrip(routeParam(config, "id"));
    return guarded(VEHICLE_PERMISSIONS.update, () => {
      const v = store().get(routeParam(config, "id"));
      if (!v) return notFound();
      const body = parseJsonBody(config.data);
      if (body.version !== v.version) return fail(409, "OPTIMISTIC_LOCK", "Changed meanwhile");
      if (trip && readString(body.status) !== "AVAILABLE") return onTrip("VEHICLE_ON_TRIP", trip);
      Object.assign(v, { status: readString(body.status) as Status, version: v.version + 1 });
      log(v, "STATUS");
      return ok(view(v));
    });
  });
  registerMockRoute("POST", `${PATH}/:id/transfer`, async (config) => {
    const trip = await vehicleTrip(routeParam(config, "id"));
    return guarded(VEHICLE_PERMISSIONS.update, () => {
      const v = store().get(routeParam(config, "id"));
      if (!v) return notFound();
      const body = parseJsonBody(config.data);
      if (body.version !== v.version) return fail(409, "OPTIMISTIC_LOCK", "Changed meanwhile");
      if (trip) return onTrip("VEHICLE_ON_TRIP", trip);
      const to = readString(body.toWarehouseId);
      if (to === v.warehouseId) return invalid("toWarehouseId", "VEHICLE_TRANSFER_SAME_WAREHOUSE");
      if (!getWarehouseStore().warehouses.has(to))
        return fail(404, "WAREHOUSE_NOT_FOUND", "Warehouse not found");
      const from = v.warehouseId;
      Object.assign(v, { warehouseId: to, version: v.version + 1 });
      log(v, "TRANSFERRED", { fromWarehouseId: from, reason: readString(body.reason) });
      return ok(view(v));
    });
  });
}
