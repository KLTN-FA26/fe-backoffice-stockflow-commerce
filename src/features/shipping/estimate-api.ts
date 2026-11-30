import { useQuery } from "@tanstack/react-query";

import { CARRIER_ESTIMATE_TIMES } from "@/constants";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { api } from "@/lib/api/client";

import { loadPath } from "./api";
import { beCarrierEstimateSchema } from "./estimate-schemas";

import type { CarrierEstimate } from "./estimate-schemas";

export const carrierEstimateKeys = {
  all: ["carrier-estimate"] as const,
  load: (
    loadId: string,
    carrierId: string,
    pickupAt: string | undefined,
    stops: readonly string[],
  ) => [...carrierEstimateKeys.all, loadId, carrierId, pickupAt ?? "now", stops.join(",")] as const,
};

/**
 * Bảng giá tham khảo (09 BR-30). BE không bao giờ trả lỗi vì hãng (từ chối / không trả lời → `available: false` kèm lý
 * do); lỗi mạng ở đây thành `null` — hộp thoại hiện một dòng, không toast, không chặn nút tạo đơn.
 */
export async function fetchCarrierEstimate(
  loadId: string,
  carrierId: string,
  pickupAt: string | undefined,
  stops: readonly string[],
  signal?: AbortSignal,
): Promise<CarrierEstimate | null> {
  try {
    const { data } = await api.get<unknown>(`${loadPath(loadId)}/carrier-estimate`, {
      params: {
        carrierId,
        pickupAt,
        stopShipmentIds: stops.length > 0 ? stops.join(",") : undefined,
      },
      signal,
    });
    const parsed = beCarrierEstimateSchema.safeParse(data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Chỉ hỏi khi hãng đặt xe qua API (`enabled`). Hãng thường không có bảng giá — không gọi gì.
 * `pickupAt`: ISO instant (undefined = sớm nhất).
 */
export function useCarrierEstimate(args: {
  enabled: boolean;
  loadId: string;
  carrierId: string;
  pickupAt: string | undefined;
  stops: readonly string[];
}) {
  const pickupAt = useDebouncedValue(args.pickupAt, CARRIER_ESTIMATE_TIMES.debounceMs);
  const stops = useDebouncedValue(args.stops, CARRIER_ESTIMATE_TIMES.debounceMs);
  return useQuery({
    queryKey: carrierEstimateKeys.load(args.loadId, args.carrierId, pickupAt, stops),
    queryFn: ({ signal }) =>
      fetchCarrierEstimate(args.loadId, args.carrierId, pickupAt, stops, signal),
    enabled: args.enabled && args.carrierId !== "",
    staleTime: CARRIER_ESTIMATE_TIMES.staleMs,
    retry: false,
  });
}
