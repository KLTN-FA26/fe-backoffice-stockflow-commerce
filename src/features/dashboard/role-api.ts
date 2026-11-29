import { DASHBOARD_LABELS } from "@/constants/dashboard";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { addDays, todayIso } from "@/lib/date-range";

import { countPageDto } from "./schemas";

/** Một trang cỡ 1 → `totalElements` (cùng cách đếm của các ô KPI). */
export async function fetchFilteredCount(
  path: string,
  params: Readonly<Record<string, string>>,
  signal?: AbortSignal,
): Promise<number> {
  const { data } = await api.get<unknown>(path, {
    params: { page: 0, size: 1, ...params },
    signal,
  });
  const parsed = countPageDto.safeParse(data);
  if (!parsed.success)
    throw new ApiError(502, "INVALID_DASHBOARD_CONTRACT", DASHBOARD_LABELS.unavailableHint);
  return parsed.data.totalElements;
}

/** Tổng của nhiều nguồn đếm (vd yêu cầu báo giá đơn lẻ + dự án). */
export async function fetchCounts(
  sources: readonly { path: string; params: Readonly<Record<string, string>> }[],
  signal?: AbortSignal,
): Promise<number> {
  const counts = await Promise.all(
    sources.map((source) => fetchFilteredCount(source.path, source.params, signal)),
  );
  return counts.reduce((sum, value) => sum + value, 0);
}

/**
 * Báo giá đã gửi (SENT) hết hiệu lực trong `withinDays` ngày làm việc Việt Nam tới — BE lọc `validUntilTo` (Q-1,
 * HOP-DONG-API-1 §C-Q), thay cách đọc 100 báo giá rồi đếm ở FE. Cùng tham số với link của ô.
 */
export function expiringQuotesParams(
  withinDays: number,
  today: string = todayIso(),
): Record<string, string> {
  return { status: "SENT", validUntilTo: addDays(today, withinDays) };
}
