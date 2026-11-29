/** Hàng chờ lịch thanh toán — query hooks. */

import { createListQuery } from "@/lib/api/query-factory";

import { listPaymentScheduleQueue } from "./api";

import type { QueryKeys } from "@/lib/api/query-factory";
import type { PaymentScheduleQueueParams } from "./api";
import type { PaymentScheduleQueueRow } from "./types";

const ROOT = ["customers", "payment-schedules"] as const;

/** Dưới gốc `customers`: duyệt / lưu ở tab của hồ sơ khách (invalidate `customers`) làm mới cả hàng chờ. */
export const paymentScheduleQueueKeys: QueryKeys<PaymentScheduleQueueParams> = {
  all: ROOT,
  list: (params) => [...ROOT, "list", params] as const,
  detail: (id) => [...ROOT, "detail", id] as const,
};

export const usePaymentScheduleQueue = createListQuery<
  PaymentScheduleQueueRow,
  PaymentScheduleQueueParams
>(paymentScheduleQueueKeys, listPaymentScheduleQueue);
