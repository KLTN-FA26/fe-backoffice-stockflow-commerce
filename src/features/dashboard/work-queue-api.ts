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

import type { WorkQueueCountField, WorkQueueRow } from "./work-queues";

/** Hợp đồng BE lệch (thiếu trường đếm) → lỗi rõ ràng, không bao giờ thay bằng số đoán. */
function contractError(): ApiError {
  return new ApiError(502, "INVALID_DASHBOARD_CONTRACT", DASHBOARD_LABELS.unavailableHint);
}

/** Câu trả lời của một lệnh đếm: số việc, và dòng đầu của trang cỡ 1 (khi số là 1 thì đó là cả hàng chờ). */
export interface WorkQueueAnswer {
  count: number;
  first?: unknown;
}

/** Đọc trường có tên của các endpoint không phải trang danh sách thường. */
function countOf(field: Exclude<WorkQueueCountField, "totalElements">, data: unknown): number {
  if (field === "count") {
    const parsed = countResponseDto.safeParse(data);
    if (!parsed.success) throw contractError();
    return parsed.data.count;
  }
  if (field === "items") {
    const parsed = listCountDto.safeParse(data);
    if (!parsed.success) throw contractError();
    return parsed.data.length;
  }
  if (field === "rows.totalElements" || field === "orderCount") {
    const parsed = progressCountDto.safeParse(data);
    if (!parsed.success) throw contractError();
    return field === "orderCount" ? parsed.data.orderCount : parsed.data.rows.totalElements;
  }
  const parsed = summaryCountDto.safeParse(data);
  if (!parsed.success) throw contractError();
  const { total, awaitingShippingWarehouse = 0, onHold = 0, items, truncated } = parsed.data;
  if (field === "total") return total;
  if (items?.length === total && !truncated)
    return items.filter((item) => !!item.shippingWarehouseId && item.holdReason == null).length;
  return Math.max(0, total - awaitingShippingWarehouse - onHold);
}

/** MỘT hàng việc — đúng một lệnh BE (§E2). */
export async function fetchWorkQueue(
  row: WorkQueueRow,
  signal?: AbortSignal,
): Promise<WorkQueueAnswer> {
  const { data } = await api.get<unknown>(row.path, {
    params: workQueueRequestParams(row),
    signal,
  });
  if (row.field !== "totalElements") return { count: countOf(row.field, data) };
  const parsed = countPageDto.safeParse(data);
  if (!parsed.success) throw contractError();
  return { count: parsed.data.totalElements, first: parsed.data.items?.[0] };
}
