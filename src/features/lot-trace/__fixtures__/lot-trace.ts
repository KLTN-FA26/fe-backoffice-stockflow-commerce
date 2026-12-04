/**
 * JSON đúng như BE `LotTraceController` trả (sau khi interceptor bóc `ApiResponse`): tên trường của
 * `inventory/internal/controller/dto/LotTraceResponse.java`, trường null bị bỏ (`non_null`) — không có trường nào BE không
 * gửi. Dùng cho test màn và test schema.
 */

export const LOT_ID = "0f1e2d3c-0000-4000-8000-00000000a001";
export const PO_ID = "0f1e2d3c-0000-4000-8000-00000000b001";
export const WAREHOUSE_ID = "0f1e2d3c-0000-4000-8000-00000000c001";
export const ORDER_PICKED = "0f1e2d3c-0000-4000-8000-00000000d001";
export const ORDER_HELD = "0f1e2d3c-0000-4000-8000-00000000d002";

/** `LotTraceResponse.Lot` của một lô theo Đơn sản xuất. */
export const beLot = {
  lotId: LOT_ID,
  sku: "LY-500",
  lotNumber: "PRD-20261101-0001",
  receivedAt: "2026-11-02T03:00:00Z",
  origin: "PRODUCTION_ORDER",
  receivingWarehouseId: WAREHOUSE_ID,
  receivedQuantity: 1000,
  onHand: 400,
  available: 300,
  held: 100,
  productionOrderId: PO_ID,
  productionOrderCode: "PRD-20261101-0001",
  receivingWarehouseCode: "HCM",
  receivingWarehouseName: "Kho Thủ Đức",
};

/** Lô tồn vào kho không có phiếu nhận: không Đơn sản xuất, không kho nhận, không ngày nhập (các trường bị bỏ). */
export const beUntracedLot = {
  lotId: "0f1e2d3c-0000-4000-8000-00000000a002",
  sku: "LY-500",
  lotNumber: "OPENING-2026",
  origin: "UNTRACED",
  receivedQuantity: 0,
  onHand: 24,
  available: 24,
  held: 0,
};

/** `LotTraceResponse` — vị trí thứ hai đang kiểm kê: `onHand` / `held` bị bỏ, `hiddenDuringCount` true. */
export const beLotTrace = {
  lot: beLot,
  balances: [
    {
      locationCode: "HCM-A-01-01",
      status: "AVAILABLE",
      onHand: 300,
      held: 100,
      hiddenDuringCount: false,
    },
    { locationCode: "HCM-B-02-03", status: "AVAILABLE", hiddenDuringCount: true },
  ],
  holds: [
    {
      reservationId: "0f1e2d3c-0000-4000-8000-00000000e001",
      orderId: ORDER_HELD,
      orderNumber: "SO-20261120-0002",
      locationCode: "HCM-A-01-01",
      quantity: 100,
      status: "HELD",
      reservedAt: "2026-11-20T02:00:00Z",
    },
    {
      reservationId: "0f1e2d3c-0000-4000-8000-00000000e002",
      orderId: ORDER_PICKED,
      orderNumber: "SO-20261110-0001",
      allocatedFrom: "0f1e2d3c-0000-4000-8000-00000000e003",
      locationCode: "HCM-A-01-02",
      quantity: 600,
      status: "CONSUMED",
      reservedAt: "2026-11-10T02:00:00Z",
      closedAt: "2026-11-11T02:00:00Z",
    },
  ],
  orders: [
    {
      orderId: ORDER_PICKED,
      orderNumber: "SO-20261110-0001",
      picked: 600,
      putBack: 50,
      firstAt: "2026-11-11T02:00:00Z",
      lastAt: "2026-11-12T02:00:00Z",
    },
  ],
};

/** `LotTraceResponse.Movement` — nhập (không có "từ"), lấy hàng cho đơn (không có "đến"), một loại BE mới. */
export const beLotMovements = [
  {
    movementId: "0f1e2d3c-0000-4000-8000-00000000f001",
    type: "RECEIPT",
    toLocation: "HCM-STAGING-01",
    quantity: 1000,
    toStatus: "INBOUND",
    referenceType: "GOODS_RECEIPT_LINE",
    referenceId: "0f1e2d3c-0000-4000-8000-00000000f101",
    actorId: "0f1e2d3c-0000-4000-8000-00000000f201",
    occurredAt: "2026-11-02T03:00:00Z",
    actorName: "Trần Thủ Kho",
  },
  {
    movementId: "0f1e2d3c-0000-4000-8000-00000000f002",
    type: "PICK",
    fromLocation: "HCM-A-01-02",
    quantity: 600,
    fromStatus: "AVAILABLE",
    referenceType: "PICK_LINE",
    referenceId: "0f1e2d3c-0000-4000-8000-00000000f102",
    orderId: ORDER_PICKED,
    orderNumber: "SO-20261110-0001",
    occurredAt: "2026-11-11T02:00:00Z",
  },
  {
    movementId: "0f1e2d3c-0000-4000-8000-00000000f003",
    type: "NEW_KIND",
    fromLocation: "HCM-A-01-01",
    toLocation: "HCM-A-01-03",
    quantity: 10,
    referenceType: "STOCK_PACKAGE",
    referenceId: "0f1e2d3c-0000-4000-8000-00000000f103",
    occurredAt: "2026-11-13T02:00:00Z",
  },
];
