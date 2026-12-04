import { apiOrderWith } from "./order";

import type { OrderDto } from "../types";

/** Đơn BE ở trạng thái `status` (BE không còn hình thức giao — docs 17 BR-16), kèm các field ghi đè. */
export function apiOrderAt(
  status: OrderDto["status"],
  patch: Record<string, unknown> = {},
): OrderDto {
  return apiOrderWith({ status, ...patch });
}
