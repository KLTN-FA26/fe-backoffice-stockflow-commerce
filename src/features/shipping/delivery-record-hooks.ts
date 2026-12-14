"use client";

/**
 * Shipping — truy vấn + mutation của kết quả giao từng thùng và sự cố vận chuyển (hợp đồng P5). Nhập thay kết quả: response
 * là lô mới nhất → ghi cache chi tiết; danh sách lô, chuyến (trạng thái lô / nút "Về kho"), đơn, hoá đơn nháp và đợt thanh toán
 * được tải lại (docs 09 §4.3). Ghi sự cố: response là chuyến mới nhất (danh sách sự cố).
 */

import { useQuery } from "@tanstack/react-query";

import { TOAST_MESSAGES } from "@/constants";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { createMutation } from "@/lib/api/query-factory";

import {
  cancelLoadIncident,
  listShipmentCartons,
  recordDeliveryOnBehalf,
  recordLoadIncident,
  updateIncidentPackages,
} from "./delivery-record-api";
import { toastIfStale, withLoadCache } from "./mutations";
import { loadKeys, shipmentKeys } from "./queries";
import { DELIVERY_FOLLOWERS, withShipmentCache } from "./shipment-mutations";

import type {
  CancelIncidentInput,
  DeliveryRecordInput,
  IncidentPackagesInput,
  Load,
  LoadIncidentInput,
  Shipment,
} from "./types";

const T = TOAST_MESSAGES.shipping;

export const shipmentCartonsKey = (shipmentId: string) =>
  [...shipmentKeys.all, "cartons", shipmentId] as const;

/** Thùng của lô trên chuyến (`GET …/cartons`) — chỉ tải khi hộp thoại nhập thay mở. */
export function useShipmentCartons(shipmentId: string, enabled = true) {
  return useQuery({
    queryKey: shipmentCartonsKey(shipmentId),
    queryFn: ({ signal }) => listShipmentCartons(shipmentId, signal),
    enabled: enabled && !!shipmentId,
    ...QUERY_TIMES.detail,
  });
}

/** Nhập thay kết quả giao (GT-16): hộp thoại hiện lỗi inline. */
export const useRecordDeliveryOnBehalf = withShipmentCache(
  createMutation<DeliveryRecordInput, Shipment>(recordDeliveryOnBehalf, {
    invalidate: [shipmentKeys.all, loadKeys.all, ...DELIVERY_FOLLOWERS],
    successMessage: T.deliveryRecorded,
    showErrorToast: false,
  }),
);

/** Ghi sự cố rời trên chuyến (BR-53): hộp thoại hiện lỗi inline; lỗi dữ liệu cũ vẫn toast và tải lại chuyến. */
export const useRecordLoadIncident = withLoadCache(
  createMutation<LoadIncidentInput, Load>(recordLoadIncident, {
    invalidate: [loadKeys.all],
    successMessage: T.incidentRecorded,
    showErrorToast: false,
    onError: toastIfStale,
  }),
  (input) => input.loadId,
);

/** Huỷ sự cố (P6, lý do bắt buộc): hộp thoại hiện lỗi inline; lô của chuyến có thể đổi nhóm thiếu → tải lại cả lô. */
export const useCancelLoadIncident = withLoadCache(
  createMutation<CancelIncidentInput, Load>(cancelLoadIncident, {
    invalidate: [loadKeys.all, shipmentKeys.all],
    successMessage: T.incidentCancelled,
    showErrorToast: false,
    onError: toastIfStale,
  }),
  (input) => input.loadId,
);

/** Sửa thùng của sự cố (P6): hộp thoại hiện lỗi inline. */
export const useUpdateIncidentPackages = withLoadCache(
  createMutation<IncidentPackagesInput, Load>(updateIncidentPackages, {
    invalidate: [loadKeys.all, shipmentKeys.all],
    successMessage: T.incidentPackagesUpdated,
    showErrorToast: false,
    onError: toastIfStale,
  }),
  (input) => input.loadId,
);
