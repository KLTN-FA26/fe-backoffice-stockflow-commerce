/**
 * Mock module 06 theo hợp đồng BE (`WarehouseController`, `ZoneController`): danh mục kho, khai báo kho (địa chỉ Goong
 * bắt buộc — gộp địa chỉ kho 05/12), đặt địa chỉ một lần, zone. Kệ / khu vực / tường-cửa ở `mock-routes-warehouse-shelves.ts`, sửa (PUT) ở
 * `mock-routes-warehouse-edits.ts`; `GET /warehouses/{id}/layout` ở
 * `mock-routes-warehouse-layout.ts` (đọc store này trước). Chỉ dùng khi USE_MOCK=true.
 */

import { WAREHOUSE_LOCATION_PERMISSIONS, WAREHOUSE_PERMISSIONS } from "@/constants";

import { registerMockRoute } from "./mock-adapter";
import {
  bodyOf,
  fail,
  ok,
  optimisticLock,
  pageOf,
  pathParams,
  queryOf,
  text,
} from "./mock-route-utils";
import { registerLocationLabelMockRoutes } from "./mock-routes-location-labels";
import { registerWarehouseEditMockRoutes } from "./mock-routes-warehouse-edits";
import { registerWarehouseShelfMockRoutes } from "./mock-routes-warehouse-shelves";
import {
  forbidden,
  invalid,
  locationPart,
  mockCan,
  notFound,
  warehouseOf,
} from "./mock-warehouse-rules";
import { getWarehouseStore } from "./mock-warehouse-store";

import type { MockWarehouse } from "./mock-warehouse-store";

const positiveMeasure = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 && Math.round(n * 1000) === n * 1000 ? n : null;
};

type MockPoint = Pick<MockWarehouse, "latitude" | "longitude" | "geoSource">;

/**
 * BE `GeoPoint`: thiếu cả ba → `"missing"` (400 `WAREHOUSE_ADDRESS_POINT_REQUIRED`); nửa bộ, ngoài khung Việt Nam
 * (lat 6–24, lng 102–118) hoặc nguồn khác GOONG / PIN → `"invalid"` (400 `VALIDATION_FAILED`).
 */
function pointOf(body: Record<string, unknown>): MockPoint | "missing" | "invalid" {
  const parts = [body.latitude, body.longitude, body.geoSource];
  if (parts.every((part) => part === undefined || part === null)) return "missing";
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  const geoSource = body.geoSource;
  if (parts.some((part) => part === undefined || part === null)) return "invalid";
  if (geoSource !== "GOONG" && geoSource !== "PIN") return "invalid";
  if (!(latitude >= 6 && latitude <= 24 && longitude >= 102 && longitude <= 118)) return "invalid";
  return { latitude, longitude, geoSource };
}

const pointRefusal = (point: "missing" | "invalid") =>
  point === "missing"
    ? fail(400, "WAREHOUSE_ADDRESS_POINT_REQUIRED", "Choose the warehouse address on the map")
    : invalid("latitude", "must be a point inside Vietnam");

const addressLocked = () =>
  fail(409, "WAREHOUSE_ADDRESS_LOCKED", "The warehouse address is set and cannot change");

function registerWarehouseRoutes(): void {
  registerMockRoute("GET", "/warehouses", async (config) => {
    const params = queryOf(config);
    const q = (params.get("q") ?? "").trim().toLowerCase();
    const status = params.get("status");
    const rows = [...getWarehouseStore().warehouses.values()]
      .filter((w) => !status || w.status === status.toUpperCase())
      .filter((w) => !q || `${w.prefix} ${w.name}`.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, "vi"));
    const page = Math.max(0, Number(params.get("page")) || 0);
    const size = Math.max(1, Number(params.get("size")) || 20);
    return ok(pageOf(rows, page, size));
  });

  registerMockRoute("GET", "/warehouses/:id", async (config) => {
    const warehouse = warehouseOf(pathParams(config).id ?? "");
    return warehouse ? ok(warehouse) : notFound();
  });

  registerMockRoute("POST", "/warehouses", async (config) => {
    if (!(await mockCan(WAREHOUSE_PERMISSIONS.create))) return forbidden();
    const body = bodyOf(config);
    const prefix = locationPart(body.prefix, 10);
    if (!prefix) return invalid("prefix", "must match [A-Za-z0-9]{1,10}");
    const name = text(body.name);
    const address = text(body.address);
    if (!name || name.length > 200) return invalid("name", "must not be blank");
    if (!address || address.length > 500) return invalid("address", "must not be blank");
    const point = pointOf(body);
    if (point === "missing" || point === "invalid") return pointRefusal(point);
    if (body.mapUnit !== "M") return invalid("mapUnit", "must not be null");
    const mapWidth = positiveMeasure(body.mapWidth);
    const mapHeight = positiveMeasure(body.mapHeight);
    if (mapWidth === null) return invalid("mapWidth", "must be greater than 0");
    if (mapHeight === null) return invalid("mapHeight", "must be greater than 0");
    const { warehouses } = getWarehouseStore();
    if ([...warehouses.values()].some((w) => w.prefix === prefix))
      return fail(409, "WAREHOUSE_PREFIX_ALREADY_EXISTS", "This prefix is already in use");
    const warehouse: MockWarehouse = {
      id: crypto.randomUUID(),
      prefix,
      name,
      address,
      returnAddress: text(body.returnAddress) || null,
      ...point,
      mapUnit: "M",
      mapWidth,
      mapHeight,
      status: "ACTIVE",
      version: 0,
      createdAt: new Date().toISOString(),
    };
    warehouses.set(warehouse.id, warehouse);
    return ok(warehouse, 201);
  });

  // Gộp địa chỉ kho 05/12: đặt địa chỉ một lần, chỉ khi kho chưa có toạ độ (đã có → 409 trước cả kiểm version).
  registerMockRoute("POST", "/warehouses/:id/address", async (config) => {
    if (!(await mockCan(WAREHOUSE_PERMISSIONS.update))) return forbidden();
    const warehouse = warehouseOf(pathParams(config).id ?? "");
    if (!warehouse) return notFound();
    if (warehouse.latitude !== null) return addressLocked();
    const body = bodyOf(config);
    const address = text(body.address);
    if (!address || address.length > 500) return invalid("address", "must not be blank");
    const point = pointOf(body);
    if (point === "missing" || point === "invalid") return invalid("latitude", "must not be null");
    if (Number(body.version) !== warehouse.version) return optimisticLock();
    Object.assign(warehouse, { address, ...point, version: warehouse.version + 1 });
    return ok(warehouse);
  });

  registerMockRoute("POST", "/warehouses/:id/zones", async (config) => {
    if (!(await mockCan(WAREHOUSE_LOCATION_PERMISSIONS.create))) return forbidden();
    const warehouse = warehouseOf(pathParams(config).id ?? "");
    if (!warehouse) return notFound();
    const body = bodyOf(config);
    const name = text(body.name);
    if (!name || name.length > 100) return invalid("name", "must not be blank");
    const color = text(body.color) || null;
    if (color && !/^#[0-9A-Fa-f]{6}$/.test(color)) return invalid("color", "must be #RRGGBB");
    const { zones } = getWarehouseStore();
    const taken = zones.some(
      (z) => z.warehouseId === warehouse.id && z.name.toLowerCase() === name.toLowerCase(),
    );
    if (taken) return fail(409, "ZONE_NAME_ALREADY_EXISTS", "This zone name is already in use");
    const zone = { id: crypto.randomUUID(), warehouseId: warehouse.id, name, color, version: 0 };
    zones.push(zone);
    return ok(zone, 201);
  });
}

export function registerWarehouseMockRoutes(): void {
  registerWarehouseRoutes();
  registerWarehouseShelfMockRoutes();
  registerWarehouseEditMockRoutes();
  registerLocationLabelMockRoutes();
}
