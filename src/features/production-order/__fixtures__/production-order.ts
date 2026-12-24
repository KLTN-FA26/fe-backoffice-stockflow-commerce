/**
 * Fixture theo hợp đồng BE `ProductionOrderResponse` / `Workshop` (ADR-0023) — dùng chung cho test đơn vị
 * và test màn hình. Id cố định, không có trong dữ liệu thật.
 */

import {
  DELAY_ALERT_PERMISSIONS,
  ORDER_DELIVERY_BATCH_PERMISSIONS,
  PRODUCTION_ORDER_PERMISSIONS,
  PRODUCTION_SCHEDULE_PERMISSIONS,
  WORKSHOP_PERMISSIONS,
} from "@/constants";
import {
  PRODUCTION_DISPATCH_PERMISSIONS,
  PRODUCTION_HANDOVER_PERMISSIONS,
} from "@/constants/permissions";

import type { PermissionCode } from "@/lib/auth";
import type { ProductionOrder } from "../types";
import type { WorkshopOption, WorkshopOptionLine, WriteOff } from "../workshop-choice-schemas";

export const COORDINATOR_ID = "11111111-1111-4111-8111-111111111111";
export const MANAGER_ID = "22222222-2222-4222-8222-222222222222";
export const WORKSHOP_ID = "33333333-3333-4333-8333-333333333333";
export const OTHER_WORKSHOP_ID = "99999999-0000-4000-8000-000000000009";
export const WAREHOUSE_ID = "88888888-8888-4888-8888-888888888888";

const PO = PRODUCTION_ORDER_PERMISSIONS;
// BE V20261124000650: mọi vai đọc hợp đồng (Sale, Sales Manager, Điều phối sản xuất) và vai release đọc lịch giao
const BATCHES = ORDER_DELIVERY_BATCH_PERMISSIONS.read;
// Phiếu đơn sản xuất và hồ sơ in từng dòng — PC, SM, WM; Sale không có
const DISPATCH = PRODUCTION_DISPATCH_PERMISSIONS.read;

/** Mã quyền theo BE PermissionMatrixTest — FE chỉ đọc mã, không đọc tên vai trò. */
export const PRODUCTION_ACTORS = {
  coordinator: [
    PO.viewPage,
    PO.read,
    PO.create,
    PO.update,
    WORKSHOP_PERMISSIONS.read,
    WORKSHOP_PERMISSIONS.create,
    WORKSHOP_PERMISSIONS.update,
    PRODUCTION_SCHEDULE_PERMISSIONS.viewPage,
    PRODUCTION_SCHEDULE_PERMISSIONS.read,
    BATCHES,
    // BE V20261209000400: Điều phối sản xuất đọc cảnh báo trễ (BE bỏ DELIVERY_LATE — BR-30)
    DELAY_ALERT_PERMISSIONS.read,
    DISPATCH,
    PRODUCTION_HANDOVER_PERMISSIONS.create,
  ] as PermissionCode[],
  // Chốt lại 2026-11-20 (BE V20261213000200): không còn duyệt — Sales Manager chỉ đọc
  salesManager: [
    PO.viewPage,
    PO.read,
    WORKSHOP_PERMISSIONS.read,
    PRODUCTION_SCHEDULE_PERMISSIONS.viewPage,
    PRODUCTION_SCHEDULE_PERMISSIONS.read,
    BATCHES,
    DISPATCH,
  ] as PermissionCode[],
  // Sale không đọc danh sách xưởng, không có `production-dispatch:READ`; tên xưởng vẫn có trên đơn và lịch.
  sales: [
    PO.viewPage,
    PO.read,
    PRODUCTION_SCHEDULE_PERMISSIONS.viewPage,
    PRODUCTION_SCHEDULE_PERMISSIONS.read,
    BATCHES,
  ] as PermissionCode[],
  warehouseManager: [PO.viewPage, PO.read, BATCHES, DISPATCH] as PermissionCode[],
};

export const actorOf = (codes: readonly PermissionCode[]) => (code: PermissionCode) =>
  codes.includes(code);

export function productionOrder(overrides: Partial<ProductionOrder> = {}): ProductionOrder {
  return {
    id: "44444444-4444-4444-8444-444444444444",
    code: "PRD-20261120-0001",
    salesOrderId: "55555555-5555-4555-8555-555555555555",
    deliveryBatchId: "66666666-6666-4666-8666-666666666666",
    customerId: "77777777-7777-4777-8777-777777777777",
    deliveryBatchSeq: 2,
    workshopId: WORKSHOP_ID,
    workshopCode: "XUONG-01",
    workshopName: "Xưởng In Minh Phát",
    kind: "STANDARD",
    receivingWarehouseId: WAREHOUSE_ID,
    needByDate: "2026-12-10",
    status: "DRAFT",
    sampleApprovalRequired: true,
    sampleRequiredByDefault: true,
    drawnUpBy: COORDINATOR_ID,
    capacity: {
      board: {
        warehouseId: "88888888-8888-4888-8888-888888888888",
        warehouseCode: "HCM",
        warehouseName: "Kho HCM",
        projectedFreeM3: 12.5,
        pendingM3: 4,
        freeIfAllApprovedM3: 8.5,
      },
      neededM3: 3.2,
      exceedsProjected: false,
      exceedsIfAllApproved: false,
    },
    lines: [
      {
        id: "line-1",
        orderLineId: "ol-1",
        sku: "CUS-TEE-001",
        cartons: 10,
        unitsPerCarton: 50,
        totalUnits: 500,
        receivedCartons: 0,
        awaitingReceiptCartons: 0,
        remainingCartons: 10,
      },
      {
        id: "line-2",
        orderLineId: "ol-2",
        sku: "CUS-CUP-002",
        cartons: 4,
        unitsPerCarton: 24,
        totalUnits: 96,
        packingRequirements: "Dán nhãn mặt trước",
        receivedCartons: 0,
        awaitingReceiptCartons: 0,
        remainingCartons: 4,
      },
    ],
    openHandovers: [],
    history: [{ to: "DRAFT", by: COORDINATOR_ID, at: "2026-11-20T02:00:00Z" }],
    version: 3,
    ...overrides,
  };
}

/** `GET /workshops`: danh sách phẳng, Jackson `non_null` bỏ field null. */
export const workshopDto = (overrides: Record<string, unknown> = {}) => ({
  id: WORKSHOP_ID,
  code: "XUONG-01",
  name: "Xưởng In Minh Phát",
  warehouseId: WAREHOUSE_ID,
  warehouseCode: "HCM",
  warehouseName: "Kho HCM",
  standardLeadDays: 14,
  status: "ACTIVE",
  version: 1,
  printMethods: [{ code: "FLEXO", name: "Flexo", leadDays: 7 }],
  ...overrides,
});

export const otherWorkshopDto = (overrides: Record<string, unknown> = {}) =>
  workshopDto({
    id: OTHER_WORKSHOP_ID,
    code: "XUONG-02",
    name: "Xưởng Offset Tân Phú",
    printMethods: [{ code: "OFFSET", name: "Offset", leadDays: 10 }],
    ...overrides,
  });

/** `GET /production-orders/workshop-options`: dữ kiện của một xưởng cho các dòng còn thiếu. */
export function workshopOption(overrides: Partial<WorkshopOption> = {}): WorkshopOption {
  return {
    workshopId: WORKSHOP_ID,
    workshopCode: "XUONG-01",
    workshopName: "Xưởng In Minh Phát",
    standardLeadDays: 14,
    lines: [workshopOptionLine()],
    ...overrides,
  };
}

export function workshopOptionLine(
  overrides: Partial<WorkshopOptionLine> = {},
): WorkshopOptionLine {
  return {
    orderLineId: "ol-9",
    sku: "CUS-BAG-009",
    lackingCartons: 6,
    printable: true,
    keepsPlates: true,
    ...overrides,
  };
}

/** `GET /production-orders/{id}/write-offs`. */
export function writeOff(overrides: Partial<WriteOff> = {}): WriteOff {
  return {
    adjustmentId: "adj-1",
    adjustmentNumber: "ADJ-20261201-0001",
    sku: "CUS-TEE-001",
    stockPackageId: "pkg-1",
    lpn: "LPN-000001",
    postedAt: "2026-12-01T02:00:00Z",
    ...overrides,
  };
}

export function bePage<T>(items: T[]) {
  return {
    items,
    page: 0,
    size: 15,
    totalElements: items.length,
    totalPages: items.length ? 1 : 0,
    hasNext: false,
    hasPrevious: false,
  };
}
