import { SHARED_QUERY_ROOTS } from "@/constants";
import { useQuery } from "@tanstack/react-query";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { createDetailQuery, createListQuery, createQueryKeys } from "@/lib/api/query-factory";

import { getLoad, getManifest, listLoads } from "./api";
import { getShipment, listShipments } from "./shipment-api";
import { getAssignmentOptions, listLoadAssignments } from "./assignment-api";

import type { ListLoadParams } from "./api";
import type { ListShipmentParams } from "./shipment-api";
import type { Load, LoadRow, Shipment, ShipmentRow } from "./types";

export const loadKeys = createQueryKeys<ListLoadParams>(SHARED_QUERY_ROOTS.fulfillmentLoads);
export const shipmentKeys = createQueryKeys<ListShipmentParams>("fulfillment-shipments");

export const manifestKey = (loadId: string) => [...loadKeys.all, "manifest", loadId] as const;

/** Ứng viên phân xe + lịch sử phân xe của một chuyến — dưới root chuyến xe (phân / bỏ phân làm mới cả hai). */
export const assignmentOptionsKey = (loadId: string) =>
  [...loadKeys.all, "assignment-options", loadId] as const;
export const assignmentHistoryKey = (loadId: string) =>
  [...loadKeys.all, "assignments", loadId] as const;

export const useLoads = createListQuery<LoadRow, ListLoadParams>(loadKeys, listLoads);

/** Chi tiết chuyến (SPEC 04/12/2026: không còn quét từ máy khác nên không tải lại định kỳ). */
export const useLoad = createDetailQuery<Load>(loadKeys, getLoad);

export function useManifest(loadId: string, enabled = true) {
  return useQuery({
    queryKey: manifestKey(loadId),
    queryFn: ({ signal }) => getManifest(loadId, signal),
    enabled: enabled && !!loadId,
    ...QUERY_TIMES.detail,
    // Biên bản luôn lấy bản mới: lô / kiện trên xe đổi khi gỡ lô khỏi xe
    refetchOnMount: "always",
  });
}

export const useShipments = createListQuery<ShipmentRow, ListShipmentParams>(
  shipmentKeys,
  listShipments,
);

export const useShipment = createDetailQuery<Shipment>(shipmentKeys, getShipment);

/**
 * Xe + tài xế chọn được cho chuyến (BR-42, BR-49) — luôn lấy bản mới khi mở form: ứng viên bận đổi theo chuyến khác.
 */
export function useAssignmentOptions(loadId: string, enabled = true) {
  return useQuery({
    queryKey: assignmentOptionsKey(loadId),
    queryFn: ({ signal }) => getAssignmentOptions(loadId, signal),
    enabled: enabled && !!loadId,
    ...QUERY_TIMES.detail,
    refetchOnMount: "always",
  });
}

/** Lịch sử phân / bỏ phân xe của chuyến (mới nhất trước). */
export function useLoadAssignments(loadId: string, enabled = true) {
  return useQuery({
    queryKey: assignmentHistoryKey(loadId),
    queryFn: ({ signal }) => listLoadAssignments(loadId, signal),
    enabled: enabled && !!loadId,
    ...QUERY_TIMES.detail,
    refetchOnMount: "always",
  });
}
