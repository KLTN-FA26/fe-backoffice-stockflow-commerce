/**
 * Mock `GET /reports/warehouse-floor` (BE PR #544, FE #364). Dữ liệu tĩnh theo đúng hình dạng hợp đồng (không dùng
 * `mock-data.ts`), ngày tính theo hôm nay để demo được đủ trường hợp: dòng trễ / đến hạn (urgent), đơn tạm giữ, kiểm
 * mù, lượt cất đang dở, một thẻ BE báo lỗi (`failedSections`), một thẻ vắng mặt (`myPackingSession`). Chỉ khi USE_MOCK.
 */
import { WAREHOUSE_FLOOR_API, WAREHOUSE_FLOOR_PERMISSIONS } from "@/constants/warehouse-floor";

import { addDays, todayIso } from "@/lib/date-range";

import { registerMockRoute } from "./mock-adapter";
import { fail, ok, queryOf } from "./mock-route-utils";
import { forbidden, mockCan, notFound, warehouseOf } from "./mock-warehouse-rules";

import type { AxiosRequestConfig } from "axios";

function paramOf(config: AxiosRequestConfig, name: string): string | null {
  const params: unknown = config.params;
  if (params && typeof params === "object" && !(params instanceof URLSearchParams)) {
    const value: unknown = Reflect.get(params, name);
    return value === undefined || value === null ? null : String(value);
  }
  return queryOf(config).get(name);
}

function floorOf(warehouse: { id: string; prefix: string; name: string }, rows: number) {
  const today = todayIso();
  const at = (days: number, time = "08:30:00") => `${addDays(today, days)}T${time}+07:00`;
  const p = warehouse.prefix;
  const section = <T>(severity: string, urgent: number, items: T[], count = items.length) => ({
    count,
    severity,
    urgent,
    items: items.slice(0, rows),
  });
  const pick = (n: number, status: string, windowEnd: string, extra: object = {}) => ({
    taskId: `mock-pick-${n}`,
    taskNumber: `PK-${today.replaceAll("-", "")}-000${n}`,
    orderId: `mock-order-${n}`,
    orderNumber: `SO-2026-045${n}`,
    status,
    destination: "DISPATCH",
    assignedAt: at(0, "07:10:00"),
    cartons: 12,
    pickedCartons: status === "PICKING" ? 5 : 0,
    shortCartons: status === "PICKING" ? 1 : 0,
    openCartons: status === "PICKING" ? 6 : 12,
    batchSeq: 2,
    windowStart: addDays(today, -2),
    windowEnd,
    orderStatus: "PICKING",
    ...extra,
  });
  return {
    generatedAt: new Date().toISOString(),
    businessDate: today,
    warehouse: { id: warehouse.id, code: p, name: warehouse.name },
    myPickTasks: section("CRITICAL", 2, [
      pick(7, "PICKING", addDays(today, -1)),
      pick(8, "PENDING", today),
      pick(9, "PENDING", addDays(today, 2), { orderStatus: "ON_HOLD", holdReason: "INVENTORY" }),
    ]),
    myPutawayTrip: {
      tripId: "mock-trip-1",
      status: "IN_PROGRESS",
      startedAt: at(0, "07:45:00"),
      cartons: 8,
      onCart: 3,
      placed: 5,
      returned: 0,
      nextStop: { sequence: 3, locationCode: `${p}-A-02-03`, lpns: ["LPN000123", "LPN000124"] },
    },
    myCycleCounts: section("WARN", 0, [
      {
        countId: "mock-count-1",
        countNumber: "CC-2026-0012",
        status: "PLANNED",
        triggerType: "SHORT_PICK",
        blind: true,
        plannedDate: addDays(today, 1),
        cartons: 40,
        countedCartons: 0,
        recounts: 0,
      },
    ]),
    putawayWaiting: section(
      "WARN",
      0,
      [1, 2, 3, 4, 5, 6].map((n) => ({
        taskId: `mock-putaway-${n}`,
        receiptId: "mock-receipt-1",
        lpn: `LPN00020${n}`,
        sku: `AO-THUN-${n % 2 ? "TRANG" : "DEN"}-M`,
        units: 500,
        sourceLocationCode: `${p}-RCV-01`,
        source: n === 6 ? "QUARANTINE_RELEASE" : "RECEIPT",
      })),
      14,
    ),
    packingQueue: section("WARN", 0, [
      {
        taskId: "mock-pack-1",
        taskNumber: "PK-20261130-0003",
        orderNumber: "SO-2026-0431",
        status: "PENDING",
        pickedAt: at(-1, "16:20:00"),
        pickerName: "Trần Văn Bình",
        cartons: 10,
      },
    ]),
    // Thẻ BE đọc lỗi: FE hiện "Không tải được" riêng thẻ này
    failedSections: ["putBacks"],
    receiptsInProgress: section("INFO", 0, [
      {
        receiptId: "mock-receipt-2",
        number: "GR-2026-0088",
        receiptType: "PRODUCTION",
        productionOrderCode: "PRD-2026-0041",
        warehouseCode: p,
        status: "DRAFT",
        receivedAt: at(0, "07:30:00"),
      },
    ]),
    loadsToLoad: section("WARN", 0, [
      {
        loadId: "mock-load-1",
        code: "LD-2026-0019",
        status: "LOADING",
        carrierName: "Ahamove",
        vehiclePlate: "51C-123.45",
        shipments: 3,
        cartons: 40,
      },
      { loadId: "mock-load-2", code: "LD-2026-0020", status: "PLANNED", shipments: 2, cartons: 18 },
    ]),
    incomingProduction: section("CRITICAL", 1, [
      {
        productionOrderId: "mock-prd-1",
        code: "PRD-2026-0039",
        status: "IN_PRODUCTION",
        salesOrderNumber: "SO-2026-0440",
        deliveryBatchSeq: 1,
        needByDate: addDays(today, -1),
        expectedCompletionDate: addDays(today, 1),
        reason: "LATE",
        daysLate: 1,
        cartons: 120,
        receivedCartons: 40,
      },
      {
        productionOrderId: "mock-prd-2",
        code: "PRD-2026-0042",
        status: "IN_PRODUCTION",
        salesOrderNumber: "SO-2026-0447",
        needByDate: addDays(today, 2),
        reason: "DUE_SOON",
        cartons: 60,
        receivedCartons: 0,
      },
    ]),
    myShift: {
      received: 24,
      returned: 0,
      putAway: 30,
      picked: 42,
      checked: 18,
      labeled: 18,
      putBack: 1,
      counted: 55,
    },
  };
}

export function registerWarehouseFloorMockRoutes(): void {
  registerMockRoute("GET", WAREHOUSE_FLOOR_API, async (config) => {
    if (!(await mockCan(WAREHOUSE_FLOOR_PERMISSIONS.read))) return forbidden();
    const warehouseId = paramOf(config, "warehouseId");
    const rows = Number(paramOf(config, "rows") ?? 5);
    if (!warehouseId || !Number.isInteger(rows) || rows < 1 || rows > 20) {
      return fail(400, "VALIDATION_FAILED", "warehouseId bắt buộc, rows trong 1..20");
    }
    const warehouse = warehouseOf(warehouseId);
    return warehouse ? ok(floorOf(warehouse, rows)) : notFound();
  });
}
