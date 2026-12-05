import { SHARED_QUERY_ROOTS } from "@/constants";
import { useQuery } from "@tanstack/react-query";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { createDetailQuery, createListQuery, createQueryKeys } from "@/lib/api/query-factory";

import { getLoad, getManifest, listLoads } from "./api";
import { getShipment, listShipments } from "./shipment-api";
import { listImportWarehouses } from "./waybill-api";

import type { ListLoadParams } from "./api";
import type { ListShipmentParams } from "./shipment-api";
import type { Load, LoadRow, Shipment, ShipmentRow } from "./types";

export const loadKeys = createQueryKeys<ListLoadParams>(SHARED_QUERY_ROOTS.fulfillmentLoads);
export const shipmentKeys = createQueryKeys<ListShipmentParams>("fulfillment-shipments");

export const manifestKey = (loadId: string) => [...loadKeys.all, "manifest", loadId] as const;

/** Kho được chọn khi đặt xe hàng loạt từ file (BE giới hạn theo kho được gán) — dưới root chuyến xe. */
export const importWarehouseKey = () => [...loadKeys.all, "waybill-import-warehouses"] as const;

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

/** Kho người dùng được đặt xe hàng loạt (`fulfillment-waybill-imports:CREATE`): danh mục, ít đổi. */
export function useImportWarehouses(enabled = true) {
  return useQuery({
    queryKey: importWarehouseKey(),
    queryFn: ({ signal }) => listImportWarehouses(signal),
    enabled,
    ...QUERY_TIMES.master,
  });
}
