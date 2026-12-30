/**
 * Mock routes — xưởng in của kho theo BE `WorkshopController` (`/workshops`): danh sách là mảng (lọc `warehouseId`,
 * `status`), số thùng đang làm theo xưởng (`/progress`), chi tiết có `usage`, tạo, sửa, ngừng dùng, dùng lại. Kèm `GET /warehouse-capacity` tối thiểu: người không đọc
 * được danh mục kho (Điều phối sản xuất) lấy kho để chọn từ đó.
 */

import { WAREHOUSE_CAPACITY_PERMISSIONS, WORKSHOP_PERMISSIONS } from "@/constants/permissions";
import { OPEN_PRODUCTION_ORDER_STATUSES, WORKSHOP_LIMITS } from "@/constants/production";

import { registerMockRoute } from "./mock-adapter";
import { mockPlateSets } from "./mock-plate-set-store";
import { MOCK_PRINT_METHODS } from "./mock-print-methods";
import {
  bodyOf,
  fail,
  ok,
  optimisticLock,
  pathParams,
  queryOf,
  text,
  validationFailed,
} from "./mock-route-utils";
import { hasMockPermission } from "./mock-routes-order-schedule";
import { mockProductionOrders } from "./mock-routes-orders-actions";
import { getWarehouseStore } from "./mock-warehouse-store";
import {
  addMockWorkshop,
  mockWorkshopOf,
  mockWorkshops,
  mockWorkshopView,
} from "./mock-workshop-store";

import type { AxiosRequestConfig } from "axios";
import type { PermissionCode } from "@/lib/auth";
import type { MockResponseShape } from "./mock-route-utils";
import type { MockWorkshop, MockWorkshopMethod } from "./mock-workshop-store";

const PATH = "/workshops";
const forbidden = () => fail(403, "FORBIDDEN", "Access denied");
const notFound = () => fail(404, "WORKSHOP_NOT_FOUND", "Không tìm thấy xưởng");
const positiveInt = (value: unknown) =>
  typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;

/** BE `WorkshopService#printMethods`: cách in lạ → 404, đã tắt → 409. Trả lỗi hoặc danh sách đã kiểm. */
function methodsOf(body: Record<string, unknown>): MockWorkshopMethod[] | MockResponseShape {
  const rows = Array.isArray(body.printMethods) ? (body.printMethods as unknown[]) : [];
  const methods: MockWorkshopMethod[] = [];
  for (const row of rows) {
    const value = (row ?? {}) as Record<string, unknown>;
    const id = text(value.id);
    if (!MOCK_PRINT_METHODS.some((method) => method.id === id))
      return fail(404, "PRINT_METHOD_NOT_FOUND", "Không tìm thấy cách in");
    methods.push({
      id,
      minOrderQuantity: positiveInt(value.minOrderQuantity),
      leadTimeDays: positiveInt(value.leadTimeDays),
    });
  }
  return methods;
}

/** Phần chung của tạo / sửa: tên bắt buộc, không trùng trong kho. */
function fieldsOf(
  body: Record<string, unknown>,
  warehouseId: string,
  self?: string,
):
  | MockResponseShape
  | Pick<
      MockWorkshop,
      "name" | "managerName" | "managerPhone" | "standardLeadDays" | "printMethods"
    > {
  const name = text(body.name);
  if (!name || name.length > WORKSHOP_LIMITS.nameMax)
    return validationFailed("name", "Nhập tên xưởng");
  const taken = mockWorkshops().some(
    (row) =>
      row.id !== self &&
      row.warehouseId === warehouseId &&
      row.name.toLowerCase() === name.toLowerCase(),
  );
  if (taken) return fail(409, "WORKSHOP_NAME_TAKEN", "Kho này đã có xưởng trùng tên");
  const printMethods = methodsOf(body);
  if (!Array.isArray(printMethods)) return printMethods;
  return {
    name,
    managerName: text(body.managerName) || null,
    managerPhone: text(body.managerPhone) || null,
    standardLeadDays: positiveInt(body.standardLeadDays) ?? WORKSHOP_LIMITS.leadDaysDefault,
    printMethods,
  };
}
const isRefused = (value: object): value is MockResponseShape => "headers" in value;

function create(config: AxiosRequestConfig) {
  const body = bodyOf(config);
  const warehouseId = text(body.warehouseId);
  if (!getWarehouseStore().warehouses.has(warehouseId))
    return fail(404, "WAREHOUSE_NOT_FOUND", "Không tìm thấy kho");
  const code = text(body.code).toUpperCase();
  if (!code) return validationFailed("code", "Nhập mã xưởng");
  if (mockWorkshops().some((row) => row.code === code))
    return fail(409, "WORKSHOP_CODE_TAKEN", "Mã xưởng đã được dùng");
  const fields = fieldsOf(body, warehouseId);
  if (isRefused(fields)) return fields;
  const workshop: MockWorkshop = {
    id: `33333333-3333-4333-8333-${String(mockWorkshops().length + 400).padStart(12, "0")}`,
    warehouseId,
    code,
    ...fields,
    status: "ACTIVE",
    version: 0,
  };
  addMockWorkshop(workshop);
  return ok(mockWorkshopView(workshop), 201);
}

/** Khoá xưởng theo `version` như BE rồi chạy thay đổi. */
function change(
  config: AxiosRequestConfig,
  apply: (workshop: MockWorkshop, body: Record<string, unknown>) => MockResponseShape | null,
) {
  const workshop = mockWorkshopOf(pathParams(config).id ?? "");
  if (!workshop) return notFound();
  const body = bodyOf(config);
  if (Number(body.version) !== workshop.version) return optimisticLock();
  const refused = apply(workshop, body);
  if (refused) return refused;
  workshop.version += 1;
  return ok(mockWorkshopView(workshop));
}

const setStatus = (status: MockWorkshop["status"]) => (config: AxiosRequestConfig) =>
  change(config, (workshop) => {
    workshop.status = status;
    return null;
  });

async function guarded(
  permission: PermissionCode,
  run: () => MockResponseShape | Promise<MockResponseShape>,
) {
  return (await hasMockPermission(permission)) ? run() : forbidden();
}

/** BE: đơn đã gửi in và chưa kết thúc — trạng thái còn mở, trừ hai trạng thái chưa gửi. */
async function openOrdersOf(workshopId: string) {
  return (await mockProductionOrders()).filter(
    (order) =>
      order.workshopId === workshopId &&
      order.status !== "DRAFT" &&
      order.status !== "PENDING_APPROVAL" &&
      OPEN_PRODUCTION_ORDER_STATUSES.some((status) => status === order.status),
  );
}

/** BE `WorkshopController.ProgressResponse`: bốn số của dòng đơn sản xuất, cộng theo xưởng. */
async function progressOf(workshop: MockWorkshop) {
  const { warehouseCode, warehouseName } = mockWorkshopView(workshop);
  const orders = await openOrdersOf(workshop.id);
  const lines = orders.flatMap((order) => order.lines);
  const sum = (of: (line: (typeof lines)[number]) => number) =>
    lines.reduce((total, line) => total + of(line), 0);
  return {
    workshopId: workshop.id,
    workshopCode: workshop.code,
    workshopName: workshop.name,
    warehouseId: workshop.warehouseId,
    warehouseCode,
    warehouseName,
    status: workshop.status,
    openProductionOrders: orders.length,
    cartons: sum((line) => line.cartons),
    awaitingReceiptCartons: sum((line) => line.awaitingReceiptCartons),
    receivedCartons: sum((line) => line.receivedCartons),
    remainingCartons: sum((line) => line.remainingCartons),
  };
}

export function registerWorkshopMockRoutes(): void {
  registerMockRoute("GET", PATH, (config) =>
    guarded(WORKSHOP_PERMISSIONS.read, () => {
      const query = queryOf(config);
      const warehouseId = query.get("warehouseId");
      const status = query.get("status");
      return ok(
        mockWorkshops()
          .filter((row) => !warehouseId || row.warehouseId === warehouseId)
          .filter((row) => !status || row.status === status)
          .sort((a, b) => a.code.localeCompare(b.code))
          .map((row) => mockWorkshopView(row)),
      );
    }),
  );
  // Trước `/:id`: khớp theo thứ tự đăng ký
  registerMockRoute("GET", `${PATH}/progress`, (config) =>
    guarded(WORKSHOP_PERMISSIONS.read, async () => {
      const warehouseId = queryOf(config).get("warehouseId");
      const rows = await Promise.all(
        mockWorkshops()
          .filter((row) => !warehouseId || row.warehouseId === warehouseId)
          .sort((a, b) => a.code.localeCompare(b.code))
          .map(progressOf),
      );
      return ok(rows.filter((row) => row.status === "ACTIVE" || row.openProductionOrders > 0));
    }),
  );
  registerMockRoute("GET", `${PATH}/:id`, (config) =>
    guarded(WORKSHOP_PERMISSIONS.read, async () => {
      const workshop = mockWorkshopOf(pathParams(config).id ?? "");
      if (!workshop) return notFound();
      const plateSets = mockPlateSets().filter(
        (set) => set.holderWorkshopId === workshop.id,
      ).length;
      return ok(
        mockWorkshopView(workshop, {
          draftProductionOrders: 0,
          openProductionOrders: (await openOrdersOf(workshop.id)).length,
          plateSets,
        }),
      );
    }),
  );
  registerMockRoute("POST", PATH, (config) =>
    guarded(WORKSHOP_PERMISSIONS.create, () => create(config)),
  );
  registerMockRoute("PUT", `${PATH}/:id`, (config) =>
    guarded(WORKSHOP_PERMISSIONS.update, () =>
      change(config, (workshop, body) => {
        const fields = fieldsOf(body, workshop.warehouseId, workshop.id);
        if (isRefused(fields)) return fields;
        Object.assign(workshop, fields);
        return null;
      }),
    ),
  );
  registerMockRoute("POST", `${PATH}/:id/deactivation`, (config) =>
    guarded(WORKSHOP_PERMISSIONS.update, () => setStatus("INACTIVE")(config)),
  );
  registerMockRoute("POST", `${PATH}/:id/activation`, (config) =>
    guarded(WORKSHOP_PERMISSIONS.update, () => setStatus("ACTIVE")(config)),
  );
  registerCapacityRoute();
}

/** BE `WarehouseCapacityService.Board` của mọi kho đang hoạt động; mock chưa dựng số đo nên bảng là số 0. */
function registerCapacityRoute(): void {
  registerMockRoute("GET", "/warehouse-capacity", (config) =>
    guarded(WAREHOUSE_CAPACITY_PERMISSIONS.read, () => {
      const warehouseId = queryOf(config).get("warehouseId");
      const measures = {
        utilizationFactor: 1,
        binVolumeM3: 0,
        capacityM3: 0,
        occupiedM3: 0,
        occupiedKg: 0,
        incomingM3: 0,
        projectedFreeM3: 0,
        pendingM3: 0,
        freeIfAllApprovedM3: 0,
        outgoingM3: 0,
        binsWithoutVolume: 0,
        cartonsWithoutSize: 0,
        productionCartonsWithoutSize: 0,
        groups: [],
      };
      return ok(
        [...getWarehouseStore().warehouses.values()]
          .filter((warehouse) => warehouse.status === "ACTIVE")
          .filter((warehouse) => !warehouseId || warehouse.id === warehouseId)
          .map((warehouse) => ({
            warehouseId: warehouse.id,
            warehouseCode: warehouse.prefix,
            warehouseName: warehouse.name,
            active: true,
            ...measures,
          })),
      );
    }),
  );
}
