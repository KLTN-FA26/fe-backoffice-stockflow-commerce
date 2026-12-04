import { DASHBOARD_LABELS } from "@/constants/dashboard";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import {
  countPageDto,
  countResponseDto,
  listCountDto,
  progressCountDto,
  summaryCountDto,
} from "./schemas";
import { workQueueRequestParams } from "./work-queue-row";

import type { WorkQueueRow } from "./work-queues";

/** Hợp đồng BE lệch (thiếu trường đếm) → lỗi rõ ràng, không bao giờ thay bằng số đoán. */
function contractError(): ApiError {
  return new ApiError(502, "INVALID_DASHBOARD_CONTRACT", DASHBOARD_LABELS.unavailableHint);
}

/** Số việc của MỘT hàng — đúng một lệnh BE (§E2), đọc trường có tên của endpoint đó. */
export async function fetchWorkQueueCount(
  row: WorkQueueRow,
  signal?: AbortSignal,
): Promise<number> {
  const { data } = await api.get<unknown>(row.path, {
    params: workQueueRequestParams(row),
    signal,
  });
  if (row.field === "count") {
    const parsed = countResponseDto.safeParse(data);
    if (!parsed.success) throw contractError();
    return parsed.data.count;
  }
  if (row.field === "total" || row.field === "drawableTotal") {
    const parsed = summaryCountDto.safeParse(data);
    if (!parsed.success) throw contractError();
    const { total, awaitingShippingWarehouse = 0, onHold = 0, items, truncated } = parsed.data;
    if (row.field === "total") return total;
    if (items?.length === total && !truncated)
      return items.filter((item) => !!item.shippingWarehouseId && item.holdReason == null).length;
    return Math.max(0, total - awaitingShippingWarehouse - onHold);
  }
  if (row.field === "items") {
    const parsed = listCountDto.safeParse(data);
    if (!parsed.success) throw contractError();
    return parsed.data.length;
  }
  if (row.field === "rows.totalElements" || row.field === "orderCount") {
    const parsed = progressCountDto.safeParse(data);
    if (!parsed.success) throw contractError();
    return row.field === "orderCount" ? parsed.data.orderCount : parsed.data.rows.totalElements;
  }
  const parsed = countPageDto.safeParse(data);
  if (!parsed.success) throw contractError();
  return parsed.data.totalElements;
}
