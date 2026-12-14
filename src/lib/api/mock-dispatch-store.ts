/**
 * Store in-memory cho mock giao nguyên chuyến cho bên vận chuyển (module 09) theo hợp đồng BE hiện tại: lô giao, chuyến xe
 * (mỗi chuyến là một xe của kế hoạch xếp xe — không còn chuyến gửi kiện, không COD). Chỉ dùng khi USE_MOCK=true.
 *
 * Kiện, đơn hàng lấy từ mock-data (`packingTasks[].packages`, `orders`); mock-data chưa có lô giao nên
 * ghép ở đây, phủ đủ trạng thái để thử cả luồng: lô chờ xuất, các lô bị BE chặn bàn giao (chưa thu đợt thanh toán trước
 * khi giao / chưa tới cửa sổ giao / đơn đang giữ), xe đang xếp dở, xe đã đặt (mã vận đơn do hệ thống cấp), xe đã bàn giao có lô
 * HANDED_OVER và DELIVERY_FAILED để ghi kết quả giao.
 */

import { seedFtlScenario } from "./mock-dispatch-ftl-store";

export type MockShipmentStatus =
  | "READY_TO_DISPATCH"
  | "HANDED_OVER"
  | "DELIVERED"
  | "DELIVERED_WITH_EXCEPTIONS"
  | "DELIVERY_FAILED"
  | "RETURNED"
  | "CANCELLED";

export type MockLoadStatus =
  "PLANNED" | "ASSIGNED" | "VEHICLE_BOOKED" | "LOADING" | "DISPATCHED" | "COMPLETED" | "CANCELLED";

/** Phân xe & tài xế hiện tại của chuyến (hợp đồng P2): id trong danh mục xe / hồ sơ tài xế của mock P1. */
export interface MockAssignment {
  vehicleId: string;
  plate: string;
  driverUserId: string;
  driverName: string;
  driverPhone: string | null;
  assignedAt: string;
  assignedBy: string;
  assignedByName: string;
  note: string | null;
}

/** Một dòng lịch sử phân / bỏ phân xe (BE `load_assignment`, chỉ ghi thêm). */
export interface MockAssignmentEntry {
  id: string;
  action: "ASSIGN" | "UNASSIGN";
  vehicleId: string | null;
  vehiclePlate: string | null;
  driverUserId: string | null;
  driverName: string | null;
  driverPhone: string | null;
  note: string | null;
  reason: string | null;
  actedBy: string;
  actedByName: string;
  actedAt: string;
}

export interface MockParcel {
  packageId: string;
  labelCode: string;
  weightKg: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
}

/** Kiện của đơn đã huỷ còn trên xe — phải quét dỡ xuống trước bàn giao (BE `LoadResponse.PendingUnload`). */
export interface MockPendingUnload {
  packageId: string;
  labelCode: string;
  shipmentId: string;
  shipmentCode: string;
  reason: string;
  requestedAt: string;
  /** Có khi xe huỷ có kiểm soát (SCRUM-474): XE_HONG / SAI_XE / KIEN_KHONG_VUA / KHAC. */
  reasonCode?: string;
}

/** Phần xe của kế hoạch xếp xe: kế hoạch, kiện kế hoạch xếp lên xe, đặt xe. */
export interface MockFtlPart {
  loadPlanId: string;
  loadPlanCode: string;
  vehicleSeq: number;
  vehicleTypeCode: string;
  /** Kiện (packageId) kế hoạch xếp lên xe này — chuyến chỉ nhận và hiện đúng các kiện đó. */
  placed: Set<string>;
  bookedAt: string | null;
  bookedBy: string | null;
  bookingCancelledAt: string | null;
  bookingCancelReason: string | null;
  pendingUnloads: MockPendingUnload[];
  /** BE `carrierBookingToCancel`: chuyến huỷ sau khi đã đặt xe → kho tự huỷ xe ngoài hệ thống. */
  carrierBookingToCancel: boolean;
  /** Mã lý do của lần huỷ có kiểm soát (SCRUM-474); null với mọi cách huỷ khác. */
  cancelReasonCode?: string | null;
  /** Chuyến PLANNED thay xe đã huỷ có kiểm soát (vắng khi xe không còn gì để chở). */
  replacementLoadId?: string | null;
}

/**
 * Vì sao BE chặn bàn giao đơn của lô này (09 BR-04, BR-18): trả trong `LoadResponse.handoverWarnings` khi bắt đầu xếp và ở mỗi lần đọc chuyến đang xếp và
 * trong `details.orders` của 409 LOAD_HANDOVER_BLOCKED khi ký.
 */
export interface MockHandoverBlock {
  reasonCode: "ORDER_BALANCE_NOT_PAID" | "ORDER_INVALID_TRANSITION";
  /** Số tiền đợt thanh toán trước khi giao còn thiếu (0 khi lý do khác). */
  amountDue: number;
  deliveryBatchSeq?: number;
}

export interface MockStep {
  status: MockShipmentStatus;
  occurredAt: string;
  recordedByName: string;
  note: string | null;
}

export interface MockShipment {
  shipmentId: string;
  code: string;
  orderId: string;
  orderNumber: string;
  /** Task xuất kho / đóng gói của đơn (BE: `taskId` trên lô giao). */
  taskId: string;
  warehouseId: string;
  status: MockShipmentStatus;
  parcels: MockParcel[];
  loadId: string | null;
  readyAt: string;
  handedOverAt: string | null;
  outcomeAt: string | null;
  failureReason: string | null;
  failureNote: string | null;
  /**
   * Audit r3 EINV-1 (BE `undone_delivered_at`): lô đang "giao thất bại" do Quản lý kho sửa từ "đã giao" — thời điểm của lần
   * giao bị sửa đó; vắng / null với lô khác.
   */
  undoneDeliveredAt?: string | null;
  block: MockHandoverBlock | null;
  /** Hợp đồng P5: bản ghi giao đã ghi (dạng `ShipmentResponse.deliveryRecord`); vắng khi chưa có kết quả. */
  deliveryRecord?: Record<string, unknown> | null;
  /** Hợp đồng P6: các lần Quản lý kho sửa kết quả (dạng `ShipmentResponse.corrections[]`), mới nhất trước. */
  corrections?: Record<string, unknown>[];
  recipient: { name: string; phone: string; address: string };
  timeline: MockStep[];
  version: number;
}

export interface MockLoadedParcel {
  packageId: string;
  scanId: string;
  loadedAt: string;
  loadedBy: string;
}

/**
 * Mốc hành trình (BE `LoadResponse.TrackingMilestone`, hợp đồng P4): DEPARTED / ARRIVED (kèm lô) / RETURNED do tài xế bấm hoặc Quản
 * lý kho nhập thay (GT-16); PICKED_UP / IN_TRANSIT là mốc cũ (BE #569) — chỉ đọc, giữ giờ bên vận chuyển báo.
 */
export interface MockTrackingMilestone {
  milestone: "DEPARTED" | "ARRIVED" | "RETURNED" | "PICKED_UP" | "IN_TRANSIT";
  shipmentId?: string;
  shipmentCode?: string;
  recordedAt: string;
  recordedBy: string | null;
  recordedByName: string | null;
  enteredOnBehalf: boolean;
  note?: string;
  carrierReportedAt?: string;
}

/** Lần in gần nhất của bộ chứng từ bàn giao (BE `LoadResponse.documentPack`): `hash` = dấu vết nội dung lúc in. */
export interface MockPack {
  printId: string;
  printedAt: string;
  printedByName: string;
  hash: string;
  documents: { key: string; kind: string; refCode: string }[];
}

export interface MockLoad {
  loadId: string;
  code: string;
  warehouseId: string;
  status: MockLoadStatus;
  vehiclePlate: string | null;
  driverName: string | null;
  driverPhone: string | null;
  /** Mã vận đơn của chuyến cũ (trước XR-2) — chỉ đọc; chuyến mới không có (`code` là mã chuyến, BR-24). */
  waybillNo: string | null;
  /** Ghi chú của lần đặt xe (NC-1). */
  bookingNote: string | null;
  /** Mốc hành trình, cũ nhất trước (chỉ ghi thêm). */
  trackingMilestones: MockTrackingMilestone[];
  shipmentIds: string[];
  loaded: Map<string, MockLoadedParcel>;
  /** Xe chưa bắt đầu xếp hàng thì chưa có. */
  loadingStartedAt: string | null;
  dispatchedAt: string | null;
  carrierRepresentative: string | null;
  signatureRef: string | null;
  handoverNote: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  version: number;
  ftl: MockFtlPart;
  /** Lần in bộ chứng từ gần nhất (SPEC 04/12/2026); vắng / null khi chưa in. */
  pack?: MockPack | null;
  /** Phân xe & tài xế hiện tại (XR-2); vắng / null khi chưa phân hoặc chuyến cũ. */
  assignment?: MockAssignment | null;
  /** Lịch sử phân / bỏ phân xe, mới nhất trước. */
  assignmentLog?: MockAssignmentEntry[];
  /** Về kho (COMPLETED, BR-55): lúc, người bấm, Quản lý kho nhập thay hay không (GT-16). */
  completedAt?: string | null;
  completedByName?: string | null;
  completedOnBehalf?: boolean;
  /** Hợp đồng P5: sự cố vận chuyển của chuyến (dạng `LoadResponse.incidents[]`), cũ trước. */
  incidents?: MockIncident[];
}

/** Sự cố vận chuyển (BR-53) — dạng `LoadResponse.incidents[]`. */
export interface MockIncident {
  incidentId: string;
  type: string;
  cause: string;
  shipmentCode?: string;
  packages: { packageId: string; labelCode: string; lpn?: string }[];
  photos: { fileId: string; fileName: string; contentType: string }[];
  recordedAt: string;
  recordedByName: string;
  enteredByManager: boolean;
  cancelledAt?: string;
  /** Hợp đồng P6: lý do huỷ sự cố. */
  cancelReason?: string;
}

export interface DispatchState {
  /** Bộ đếm mã chuyến (BR-24, dùng lại bộ đếm mã vận đơn cũ): số đã cấp của một kho trong một ngày (`warehouseId|YYMMDD`). */
  waybillCounters: Map<string, number>;
  shipments: Map<string, MockShipment>;
  loads: Map<string, MockLoad>;
  warehouseNames: Map<string, { code: string; name: string; address: string }>;
}

export const MOCK_DISPATCHER = "Nhân viên kho (mock)";
/** Quản lý kho nhập thay mốc hành trình (GT-16). */
export const MOCK_WAREHOUSE_MANAGER = "Quản lý kho (mock)";
export const MOCK_COORDINATOR = "Điều phối đơn hàng (mock)";
const SEED_AT = "2026-10-20T02:00:00Z";

let store: Promise<DispatchState> | null = null;

/** Cache promise (không cache kết quả): hai request đầu chạy song song dùng chung một store. */
export function getDispatchState(): Promise<DispatchState> {
  store ??= buildState();
  return store;
}

export function resetDispatchMockStore(): void {
  store = null;
}

async function buildState(): Promise<DispatchState> {
  const { packingTasks, orders, warehouses } = await import("@/lib/mock-data");
  const state: DispatchState = {
    waybillCounters: new Map(),
    shipments: new Map(),
    loads: new Map(),
    warehouseNames: new Map(
      warehouses.map((w) => [
        w.warehouseId,
        {
          code: w.code,
          name: w.name,
          address: `${w.address.street}, ${w.address.district}, ${w.address.province}`,
        },
      ]),
    ),
  };
  // Mỗi đơn đã đóng gói xong = một lô giao; thêm kiện thứ hai ở vài lô để thấy tiến độ "1/2"
  const packed = packingTasks.filter(
    (task) => ["Packed", "Handed to Shipping"].includes(task.status) && task.packages.length > 0,
  );
  packed.forEach((task, index) => {
    const order = orders.find((o) => o.orderId === task.orderId);
    const orderNumber = order?.orderNumber ?? task.orderId;
    const parcels: MockParcel[] = task.packages.map((pkg, n) => ({
      packageId: pkg.packageId,
      labelCode: `PKG-${orderNumber}-${n + 1}`,
      weightKg: pkg.weightKg,
      lengthCm: pkg.dimensions.lengthCm,
      widthCm: pkg.dimensions.widthCm,
      heightCm: pkg.dimensions.heightCm,
    }));
    if (index % 2 === 0) {
      parcels.push({
        packageId: `${task.taskId}-extra`,
        labelCode: `PKG-${orderNumber}-${parcels.length + 1}`,
        weightKg: 0.8,
        lengthCm: 25,
        widthCm: 18,
        heightCm: 10,
      });
    }
    const address = order?.shippingAddress;
    const shipment: MockShipment = {
      shipmentId: `shp-${task.taskId}`,
      code: `${orderNumber}-S1`,
      orderId: task.orderId,
      orderNumber,
      taskId: task.taskId,
      warehouseId: task.warehouseId,
      status: "READY_TO_DISPATCH",
      parcels,
      loadId: null,
      readyAt: SEED_AT,
      handedOverAt: null,
      outcomeAt: null,
      failureReason: null,
      failureNote: null,
      block: null,
      recipient: {
        name: order?.recipientName ?? "Người nhận",
        phone: order?.recipientPhone ?? "",
        address: address
          ? `${address.street}, ${address.ward}, ${address.district}, ${address.province}`
          : "",
      },
      timeline: [
        {
          status: "READY_TO_DISPATCH",
          occurredAt: SEED_AT,
          recordedByName: "Nhân viên đóng gói (mock)",
          note: null,
        },
      ],
      version: 0,
    };
    state.shipments.set(shipment.shipmentId, shipment);
  });
  seedFtlScenario(state, orders, [...state.shipments.values()]);
  linkPartiallyFulfilledOrders(state, orders);
  return state;
}

/**
 * Lô giao mà mock đơn hàng đã dựng sẵn (`<id đơn>-SHIP-1`, đơn giao một phần): cùng id để liên kết từ chi tiết đơn sang
 * chi tiết lô mở được (BE `fk_order_shipment_shipment`: lô của đơn = lô của kho). Lô nằm trên xe đã bàn giao đầu tiên.
 */
function linkPartiallyFulfilledOrders(
  state: DispatchState,
  orders: readonly { orderId: string; orderNumber: string; status: string }[],
): void {
  const dispatched = [...state.loads.values()].find((l) => l.status === "DISPATCHED");
  const base = [...state.shipments.values()][0];
  if (!dispatched || !base) return;
  for (const order of orders.filter((o) => o.status === "Partially Fulfilled")) {
    const parcel: MockParcel = {
      packageId: `${order.orderId}-pkg-1`,
      labelCode: `PKG-${order.orderNumber}-1`,
      weightKg: 1,
      lengthCm: 20,
      widthCm: 15,
      heightCm: 10,
    };
    const shipment: MockShipment = {
      ...base,
      shipmentId: `${order.orderId}-SHIP-1`,
      code: `${order.orderNumber}-S1`,
      orderId: order.orderId,
      orderNumber: order.orderNumber,
      warehouseId: dispatched.warehouseId,
      status: "HANDED_OVER",
      parcels: [parcel],
      loadId: dispatched.loadId,
      handedOverAt: dispatched.dispatchedAt,
      block: null,
      timeline: [...base.timeline.slice(0, 1)],
    };
    state.shipments.set(shipment.shipmentId, shipment);
    dispatched.shipmentIds.push(shipment.shipmentId);
    dispatched.ftl.placed.add(parcel.packageId);
    dispatched.loaded.set(parcel.packageId, {
      packageId: parcel.packageId,
      scanId: `seed-scan-${parcel.packageId}`,
      loadedAt: dispatched.dispatchedAt ?? SEED_AT,
      loadedBy: MOCK_DISPATCHER,
    });
  }
}
