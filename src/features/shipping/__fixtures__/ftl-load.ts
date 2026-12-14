/**
 * Fixture chuyến theo contract BE hiện tại (hợp đồng P2 — XR-2): một xe của kế hoạch xếp xe ở từng bước (chưa phân xe → đã phân
 * xe & tài xế → (LOADING cũ) → đã bàn giao), kiện cần dỡ, biên bản theo xe, cảnh báo / chặn bàn giao. Trường null của BE bị BỎ
 * khỏi JSON nên fixture cũng bỏ.
 */

import { apiLoad, apiManifest, loadShipment, parcel } from "./load";

import type {
  DocumentPack,
  HandoverWarning,
  Load,
  LoadParcel,
  LoadRow,
  Manifest,
  PendingUnload,
} from "../types";

export const FTL_ID = "LD-F001";
export const OTHER_VEHICLE = { seq: "2", loadCode: "LD-F002" };

export function ftlParcel(
  code: string,
  loaded: boolean,
  patch: Partial<LoadParcel> = {},
): LoadParcel {
  return parcel(code, loaded, patch);
}

export function pendingUnload(
  code = "PKG-SO-9-1",
  patch: Partial<PendingUnload> = {},
): PendingUnload {
  return {
    packageId: `pkg-${code}`,
    labelCode: code,
    shipmentId: "shp-SO-9-S1",
    shipmentCode: "SO-9-S1",
    reason: "Đơn SO-9 đã huỷ khi xe đang xếp hàng",
    requestedAt: "2026-10-21T03:25:00Z",
    ...patch,
  };
}

/** Phân xe & tài xế của `ftlLoad()` (hợp đồng P2): xe, tài xế của kho; biển số / tài xế chụp lên chuyến (q2). */
export const ASSIGNED_VEHICLE = { vehicleId: "veh-1", plate: "51C-628.14" };
export const ASSIGNED_DRIVER = { userId: "drv-1", name: "Lê Văn Xế", phone: "0903111222" };

/** Xe số 1 của kế hoạch LP-2026-0001, đã phân xe & tài xế (ASSIGNED); lô SO-1-S1 có hai kiện. Không có đặt xe cũ. */
export function ftlLoad(patch: Partial<Load> = {}): Load {
  return apiLoad({
    loadId: FTL_ID,
    code: FTL_ID,
    status: "ASSIGNED",
    waybillNo: undefined,
    bookedAt: undefined,
    bookedBy: undefined,
    loadingStartedAt: undefined,
    vehiclePlate: ASSIGNED_VEHICLE.plate,
    driverName: ASSIGNED_DRIVER.name,
    driverPhone: ASSIGNED_DRIVER.phone,
    assignedVehicle: ASSIGNED_VEHICLE,
    assignedDriver: ASSIGNED_DRIVER,
    assignedAt: "2026-10-21T01:00:00Z",
    assignedBy: "usr-staff",
    assignedByName: "Nhân viên kho",
    shipments: [
      loadShipment("SO-1-S1", [ftlParcel("PKG-SO-1-1", false), ftlParcel("PKG-SO-1-2", false)]),
    ],
    ...patch,
  });
}

export const PACK_PRINT_ID = "11111111-1111-4111-8111-111111111111";

/**
 * Lần in bộ chứng từ bàn giao (BE `LoadResponse.documentPack`) của `ftlLoad()`: 02-VT của đơn SO-1, biên bản bàn giao, biên bản
 * giao nhận của lô SO-1-S1, sơ đồ xếp xe.
 */
export function documentPack(patch: Partial<DocumentPack> = {}): DocumentPack {
  return {
    printId: PACK_PRINT_ID,
    printedAt: "2026-10-21T02:00:00Z",
    printedByName: "Nhân viên kho",
    current: true,
    documents: [
      { key: "ISSUE_VOUCHER:ord-SO-1-S1", kind: "ISSUE_VOUCHER", refCode: "LD-F001/SO-1" },
      { key: "MANIFEST", kind: "MANIFEST", refCode: FTL_ID },
      { key: "DELIVERY_NOTE:shp-SO-1-S1", kind: "DELIVERY_NOTE", refCode: "SO-1-S1" },
      { key: "LOADING_SHEET", kind: "LOADING_SHEET", refCode: FTL_ID },
    ],
    ...patch,
  };
}

/** Đã phân xe & tài xế, CHƯA in bộ chứng từ. */
export function assignedLoad(patch: Partial<Load> = {}): Load {
  return ftlLoad(patch);
}

/** Đã phân xe & tài xế và đã in bộ chứng từ (còn khớp chuyến). */
export function packPrintedLoad(patch: Partial<Load> = {}): Load {
  return assignedLoad({ documentPack: documentPack(), ...patch });
}

/** Chưa phân xe: không xe / tài xế. */
export function plannedLoad(patch: Partial<Load> = {}): Load {
  return ftlLoad({
    status: "PLANNED",
    vehiclePlate: undefined,
    driverName: undefined,
    driverPhone: undefined,
    assignedVehicle: undefined,
    assignedDriver: undefined,
    assignedAt: undefined,
    assignedBy: undefined,
    assignedByName: undefined,
    ...patch,
  });
}

/** Chuyến cũ (trước XR-2) đã đặt xe thuê ngoài: migration đưa về PLANNED, thông tin đặt xe giữ chỉ đọc (09 §5.2 ⚠️). */
export function legacyPlannedLoad(patch: Partial<Load> = {}): Load {
  return plannedLoad({
    code: "LD-20261020-0004",
    vehiclePlate: "29C-123.45",
    driverName: "Trần Văn Cũ",
    driverPhone: "0912333444",
    waybillNo: "SFC-HAN-261020-004-1",
    bookedAt: "2026-10-20T09:00:00Z",
    bookedByName: "Nhân viên kho",
    bookedPrice: 2_300_000,
    bookingNote: "Xe thuê ngoài",
    ...patch,
  });
}

/** Chuyến LOADING cũ (trước 04/12/2026): không có phân xe, biển số / tài xế từ đặt xe thuê ngoài. */
export function loadingFtl(patch: Partial<Load> = {}): Load {
  return ftlLoad({
    status: "LOADING",
    loadingStartedAt: "2026-10-21T03:00:00Z",
    assignedVehicle: undefined,
    assignedDriver: undefined,
    assignedAt: undefined,
    ...patch,
  });
}

/** Xe đã bàn giao bằng bộ chứng từ (không người ký, không mã biên bản), thời điểm rời kho. */
export function dispatchedLoad(patch: Partial<Load> = {}): Load {
  return ftlLoad({
    status: "DISPATCHED",
    dispatchedAt: "2026-10-21T04:00:00Z",
    dispatchedByName: "Nhân viên kho",
    documentPack: documentPack(),
    ...patch,
  });
}

export function ftlRow(patch: Partial<LoadRow> = {}): LoadRow {
  return {
    loadId: FTL_ID,
    code: FTL_ID,
    warehouseId: "wh-hcm",
    status: "ASSIGNED",
    shipmentCount: 1,
    packageCount: 0,
    expectedPackageCount: 2,
    version: 2,
    orders: [],
    loadPlanId: "lp-1",
    loadPlanCode: "LP-2026-0001",
    vehicleSeq: 1,
    ...patch,
  };
}

export function ftlManifest(patch: Partial<Manifest> = {}): Manifest {
  return { ...apiManifest(), loadCode: FTL_ID, ...patch };
}

/** Đơn chưa được phép đi (BE `HandoverWarning` / một phần tử của `details.orders`). */
export function blockedOrder(patch: Partial<HandoverWarning> = {}): HandoverWarning {
  return {
    orderId: "ord-SO-2",
    orderNumber: "SO-2",
    reasonCode: "ORDER_BALANCE_NOT_PAID",
    amountDue: 15_000_000,
    currency: "VND",
    deliveryBatchSeq: 1,
    ...patch,
  };
}
