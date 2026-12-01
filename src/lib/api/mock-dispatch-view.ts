/**
 * Mock giao hàng cho hãng — dựng response đúng hình dạng BE (`LoadRowResponse`, `LoadResponse`,
 * `ManifestResponse`, `ShipmentRowResponse`, `ShipmentResponse`, `CarrierResponse`). Trường null được
 * `ok()` bỏ khỏi JSON như Jackson `non_null`.
 */

import {
  ftlDetailFields,
  ftlManifestFields,
  ftlRowFields,
  parcelsOn,
} from "./mock-dispatch-ftl-view";

import { MOCK_DISPATCHER } from "./mock-dispatch-store";
import { bookedPriceFields } from "./mock-freight-store";

import type {
  DispatchState,
  MockCarrier,
  MockLoad,
  MockParcel,
  MockShipment,
} from "./mock-dispatch-store";

const round = (value: number) => Math.round(value * 100) / 100;

/** BE `CarrierResponse`: khoá bí mật không bao giờ đi ra — chỉ cờ `*Configured`. */
export const carrierView = (carrier: MockCarrier) => ({
  carrierId: carrier.carrierId,
  code: carrier.code,
  name: carrier.name,
  contactName: carrier.contactName,
  contactPhone: carrier.contactPhone,
  status: carrier.status,
  connection: {
    connectionType: carrier.connectionType,
    webhookEnabled: carrier.connectionType !== "MANUAL",
    webhookSecretConfigured: carrier.webhookSecretConfigured,
    webhookAuthValueConfigured: carrier.connectionType === "API_BOOKING",
    apiKeyConfigured: carrier.connectionType === "API_BOOKING",
  },
  version: carrier.version,
});

const carrierOf = (state: DispatchState, id: string | null) =>
  state.carriers.find((c) => c.carrierId === id);

/** BE trả mã + tên kho cạnh `warehouseId` (#286) — lấy từ danh mục kho của mock-data. */
const warehouseRef = (state: DispatchState, warehouseId: string) => {
  const warehouse = state.warehouseNames.get(warehouseId);
  return { warehouseCode: warehouse?.code, warehouseName: warehouse?.name };
};

/* ── Lô giao ─────────────────────────────────────────────────────────── */

export function shipmentRowView(state: DispatchState, shipment: MockShipment) {
  const load = shipment.loadId ? state.loads.get(shipment.loadId) : undefined;
  return {
    shipmentId: shipment.shipmentId,
    code: shipment.code,
    orderId: shipment.orderId,
    orderNumber: shipment.orderNumber,
    taskId: shipment.taskId,
    warehouseId: shipment.warehouseId,
    ...warehouseRef(state, shipment.warehouseId),
    status: shipment.status,
    packageCount: shipment.parcels.length,
    carrierId: shipment.carrierId,
    carrierName: carrierOf(state, shipment.carrierId)?.name,
    loadId: load?.loadId,
    loadCode: load?.code,
    partial: false,
    readyAt: shipment.readyAt,
    handedOverAt: shipment.handedOverAt,
    outcomeAt: shipment.outcomeAt,
    failureReason: shipment.failureReason,
    wholeOrderHandover: false,
    version: shipment.version,
  };
}

export function shipmentDetailView(state: DispatchState, shipment: MockShipment) {
  return {
    shipment: shipmentRowView(state, shipment),
    failureNote: shipment.failureNote,
    packages: shipment.parcels.map((parcel) => ({
      packageId: parcel.packageId,
      labelCode: parcel.labelCode,
      status: "SEALED",
      weightKg: parcel.weightKg,
      lengthCm: parcel.lengthCm,
      widthCm: parcel.widthCm,
      heightCm: parcel.heightCm,
    })),
    timeline: shipment.timeline.map((step) => ({
      status: step.status,
      occurredAt: step.occurredAt,
      recordedByName: step.recordedByName,
      note: step.note,
    })),
    reasonCorrections: [],
    // Audit r3 EINV-1 (BE `ShipmentResponse.undoneDeliveredAt`): chỉ khi lô đang "giao thất bại" do sửa từ "đã giao"
    undoneDeliveredAt:
      shipment.status === "DELIVERY_FAILED" ? (shipment.undoneDeliveredAt ?? null) : null,
  };
}

/* ── Chuyến xe ───────────────────────────────────────────────────────── */

const membersOf = (state: DispatchState, load: MockLoad): MockShipment[] =>
  load.shipmentIds.map((id) => state.shipments.get(id)).filter((s): s is MockShipment => !!s);

const loadedCount = (load: MockLoad, shipment: MockShipment) =>
  parcelsOn(load, shipment).filter((parcel) => load.loaded.has(parcel.packageId)).length;

export function loadRowView(state: DispatchState, load: MockLoad) {
  const members = membersOf(state, load);
  const carrier = carrierOf(state, load.carrierId);
  return {
    loadId: load.loadId,
    code: load.code,
    warehouseId: load.warehouseId,
    ...warehouseRef(state, load.warehouseId),
    status: load.status,
    carrierId: load.carrierId,
    carrierName: carrier?.name,
    vehiclePlate: load.vehiclePlate,
    driverName: load.driverName,
    shipmentCount: members.length,
    packageCount: members.reduce((sum, s) => sum + loadedCount(load, s), 0),
    loadingStartedAt: load.loadingStartedAt,
    dispatchedAt: load.dispatchedAt,
    version: load.version,
    ...ftlRowFields(load),
  };
}

/**
 * `handoverWarnings` (bỏ khi rỗng): đơn trên xe chưa được phép đi, BE tính lại ở mỗi lần đọc khi xe đang xếp
 * (WF4-A7-WARN) — nên khi không truyền `warnings`, xe LOADING tự tính từ trạng thái hiện tại.
 */
export function loadDetailView(
  state: DispatchState,
  load: MockLoad,
  given?: readonly HandoverWarningView[],
) {
  const warnings = given ?? (load.status === "LOADING" ? handoverBlocksOf(state, load) : []);
  const members = membersOf(state, load);
  const carrier = carrierOf(state, load.carrierId);
  const expected = members.reduce((sum, s) => sum + parcelsOn(load, s).length, 0);
  const loaded = members.reduce((sum, s) => sum + loadedCount(load, s), 0);
  return {
    loadId: load.loadId,
    code: load.code,
    warehouseId: load.warehouseId,
    ...warehouseRef(state, load.warehouseId),
    status: load.status,
    carrierId: load.carrierId,
    carrierCode: carrier?.code,
    carrierName: carrier?.name,
    vehiclePlate: load.vehiclePlate,
    driverName: load.driverName,
    driverPhone: load.driverPhone,
    loadingStartedAt: load.loadingStartedAt,
    // Mock không lưu người bắt đầu xếp — cùng người kho như `dispatchedByName`
    loadingStartedByName: load.loadingStartedAt ? MOCK_DISPATCHER : null,
    dispatchedAt: load.dispatchedAt,
    dispatchedByName: load.dispatchedAt ? "Nhân viên kho (mock)" : null,
    carrierRepresentative: load.carrierRepresentative,
    signatureRef: load.signatureRef,
    handoverNote: load.handoverNote,
    cancelledAt: load.cancelledAt,
    cancelReason: load.cancelReason,
    shipmentCount: members.length,
    expectedPackageCount: expected,
    loadedPackageCount: loaded,
    version: load.version,
    ...ftlDetailFields(load, carrier),
    // VC-11 (HOP-DONG-API §3.4 F4): giá đặt xe đã lưu
    ...bookedPriceFields(load.loadId),
    handoverWarnings: warnings.length > 0 ? warnings : undefined,
    shipments: members.map((shipment) => ({
      shipmentId: shipment.shipmentId,
      code: shipment.code,
      orderId: shipment.orderId,
      orderNumber: shipment.orderNumber,
      taskId: shipment.taskId,
      status: shipment.status,
      packageCount: parcelsOn(load, shipment).length,
      loadedCount: loadedCount(load, shipment),
      packages: parcelsOn(load, shipment).map((parcel) => {
        const scan = load.loaded.get(parcel.packageId);
        return {
          packageId: parcel.packageId,
          labelCode: parcel.labelCode,
          weightKg: parcel.weightKg,
          loaded: !!scan,
          loadedAt: scan?.loadedAt,
          loadedBy: scan?.loadedBy,
          // Mock lưu sẵn tên người quét ở `loadedBy`
          loadedByName: scan?.loadedBy,
        };
      }),
    })),
  };
}

const parcelView = (load: MockLoad, parcel: MockParcel) => ({
  labelCode: parcel.labelCode,
  weightKg: parcel.weightKg,
  lengthCm: parcel.lengthCm,
  widthCm: parcel.widthCm,
  heightCm: parcel.heightCm,
  loaded: load.loaded.has(parcel.packageId),
});

export function manifestView(state: DispatchState, load: MockLoad) {
  const members = membersOf(state, load);
  const carrier = carrierOf(state, load.carrierId);
  const warehouse = state.warehouseNames.get(load.warehouseId);
  const dispatched = load.status === "DISPATCHED";
  return {
    loadCode: load.code,
    status: load.status,
    warehouseName: warehouse?.name,
    warehouseAddress: warehouse?.address,
    carrierCode: carrier?.code,
    carrierName: carrier?.name,
    carrierContactName: carrier?.contactName,
    carrierContactPhone: carrier?.contactPhone,
    vehiclePlate: load.vehiclePlate,
    driverName: load.driverName,
    driverPhone: load.driverPhone,
    carrierRepresentative: load.carrierRepresentative,
    signatureRef: load.signatureRef,
    handoverNote: load.handoverNote,
    dispatchedAt: load.dispatchedAt,
    dispatchedByName: dispatched ? "Nhân viên kho (mock)" : null,
    shipments: members.map((shipment) => ({
      shipmentCode: shipment.code,
      orderNumber: shipment.orderNumber,
      recipientName: shipment.recipient.name,
      recipientPhone: shipment.recipient.phone,
      deliveryAddress: shipment.recipient.address,
      packageCount: parcelsOn(load, shipment).length,
      weightKg: round(parcelsOn(load, shipment).reduce((sum, p) => sum + p.weightKg, 0)),
      packages: parcelsOn(load, shipment).map((parcel) => parcelView(load, parcel)),
    })),
    shipmentCount: members.length,
    packageCount: members.reduce((sum, s) => sum + parcelsOn(load, s).length, 0),
    totalWeightKg: round(
      members.reduce((sum, s) => sum + parcelsOn(load, s).reduce((w, p) => w + p.weightKg, 0), 0),
    ),
    printedAt: new Date().toISOString(),
    ...ftlManifestFields(load),
  };
}

/** BE `LoadResponse.HandoverWarning` / một phần tử của `details.orders` (09 BR-18). */
export interface HandoverWarningView {
  orderId: string;
  orderNumber: string;
  reasonCode: string;
  amountDue: number;
  currency: string;
  deliveryBatchSeq?: number;
  windowStart?: string;
}

/** Các đơn trên xe mà BE sẽ chặn bàn giao (mỗi lô là một đơn; xe chở nhiều lô cùng đơn chỉ nêu đơn một lần). */
export function handoverBlocksOf(state: DispatchState, load: MockLoad): HandoverWarningView[] {
  const seen = new Set<string>();
  return membersOf(state, load).flatMap((shipment) => {
    if (!shipment.block || seen.has(shipment.orderId)) return [];
    seen.add(shipment.orderId);
    return [
      {
        orderId: shipment.orderId,
        orderNumber: shipment.orderNumber,
        reasonCode: shipment.block.reasonCode,
        amountDue: shipment.block.amountDue,
        currency: "VND",
        deliveryBatchSeq: shipment.block.deliveryBatchSeq,
        windowStart: shipment.block.windowStart,
      },
    ];
  });
}
