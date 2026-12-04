/**
 * Fixture chuyến theo contract BE hiện tại: một xe của kế hoạch xếp xe ở từng bước (chưa đặt → đã đặt → đang xếp → đã bàn
 * giao), kiện cần dỡ, biên bản theo xe, cảnh báo / chặn bàn giao. Trường null của BE bị BỎ khỏi JSON nên fixture cũng bỏ.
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

/** Xe số 1 của kế hoạch LP-2026-0001, đã đặt xe với GHN, chưa có mã vận đơn; lô SO-1-S1 có hai kiện chưa quét. */
export function ftlLoad(patch: Partial<Load> = {}): Load {
  return apiLoad({
    loadId: FTL_ID,
    code: FTL_ID,
    status: "VEHICLE_BOOKED",
    waybillNo: undefined,
    loadingStartedAt: undefined,
    shipments: [
      loadShipment("SO-1-S1", [ftlParcel("PKG-SO-1-1", false), ftlParcel("PKG-SO-1-2", false)]),
    ],
    bookedAt: "2026-10-21T01:00:00Z",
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

/** Xe đã đặt, đủ tài xế / biển số / mã vận đơn, CHƯA in bộ chứng từ. */
export function bookedComplete(patch: Partial<Load> = {}): Load {
  return ftlLoad({ waybillNo: "GHN-250001", ...patch });
}

/** Xe đã đặt, đủ thông tin và đã in bộ chứng từ (còn khớp chuyến). */
export function packPrintedLoad(patch: Partial<Load> = {}): Load {
  return bookedComplete({ documentPack: documentPack(), ...patch });
}

/** Xe chưa đặt: không hãng / biển số / tài xế / mã vận đơn. */
export function plannedLoad(patch: Partial<Load> = {}): Load {
  return ftlLoad({
    status: "PLANNED",
    carrierId: undefined,
    carrierCode: undefined,
    carrierName: undefined,
    vehiclePlate: undefined,
    driverName: undefined,
    bookedAt: undefined,
    bookedBy: undefined,
    ...patch,
  });
}

export function loadingFtl(patch: Partial<Load> = {}): Load {
  return ftlLoad({ status: "LOADING", loadingStartedAt: "2026-10-21T03:00:00Z", ...patch });
}

/** Xe đã bàn giao bằng bộ chứng từ (không người ký, không mã biên bản), thời điểm rời kho. */
export function dispatchedLoad(patch: Partial<Load> = {}): Load {
  return ftlLoad({
    status: "DISPATCHED",
    waybillNo: "GHN-250001",
    loadingStartedAt: "2026-10-21T03:00:00Z",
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
    status: "VEHICLE_BOOKED",
    carrierId: "car-ghn",
    carrierName: "Giao Hàng Nhanh",
    shipmentCount: 1,
    packageCount: 0,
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
