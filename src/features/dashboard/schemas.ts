import { z } from "zod";

import { QUOTE_REQUEST_HOLDER_ROLES } from "@/constants/quote-costing";

const [, COORDINATOR, ACCOUNTANT] = QUOTE_REQUEST_HOLDER_ROLES;

// Counters read the paging total. The rows stay unread here: a queue of one names its document from the first of them
// (`work-queue-item-kinds.ts`), and a row of another shape must not break the number.
export const countPageDto = z.object({
  totalElements: z.number().int().nonnegative(),
  items: z.array(z.unknown()).optional(),
});

/** G-1 `GET /production-progress`: số dòng (đợt) của trang và số đơn khác nhau của mọi dòng khớp. */
export const progressCountDto = z.object({
  rows: z.object({ totalElements: z.number().int().nonnegative() }),
  orderCount: z.number().int().nonnegative(),
});

/** Danh sách không phân trang (vd `GET /identity/roles`): chỉ đếm phần tử, không đọc nội dung. */
export const listCountDto = z.array(z.unknown());

/**
 * Soát luồng 03/12: `GET /orders/releasable-batches` (`total`) và `GET /production-schedule/short-batches` (`total`,
 * `awaitingShippingWarehouse`, `onHold`). Đủ mọi items → đếm từng dòng để tránh trừ hai lần.
 */
export const summaryCountDto = z.object({
  total: z.number().int().nonnegative(),
  awaitingShippingWarehouse: z.number().int().nonnegative().optional(),
  onHold: z.number().int().nonnegative().optional(),
  items: z
    .array(
      z.object({ shippingWarehouseId: z.string().nullish(), holdReason: z.string().nullish() }),
    )
    .optional(),
  truncated: z.boolean().optional(),
});

/** Q-7 `GET /orders/delivery-failures/count` → `CountResponse`. */
export const countResponseDto = z.object({ count: z.number().int().nonnegative() });

/**
 * HOP-DONG-API-A §3 `GET /sales/work-home` — khách người gọi phụ trách / lo thay hôm nay. Mọi thời điểm là ISO-8601 UTC.
 * `assigneeUserId` / `assigneeName` hiện luôn null (bước giữ theo vai trò) nhưng vẫn đọc để hiện tên khi BE giao người.
 */
const instant = z.iso.datetime({ offset: true });

export const salesPricingWaitDto = z.object({
  pricingRequestId: z.string().min(1),
  requestNumber: z.string().min(1),
  revisionNo: z.number().int().positive(),
  customerId: z.string().min(1),
  customerName: z.string(),
  customerCode: z.string().nullish(),
  step: z.enum(["ROUTING", "COSTING"]),
  holderRole: z.enum([COORDINATOR, ACCOUNTANT]),
  assigneeUserId: z.string().nullish(),
  assigneeName: z.string().nullish(),
  waitingSince: instant,
  dueAt: instant.nullish(),
  overdue: z.boolean(),
});

export const salesWorkHomeDto = z.object({
  asOf: instant,
  unansweredQuotes: z.object({
    count: z.number().int().nonnegative(),
    oldestSentAt: instant.nullish(),
    oldestAgeDays: z.number().int().nonnegative().nullish(),
    followUpAfterDays: z.number().int().positive(),
    pastFollowUp: z.number().int().nonnegative(),
    pastSecondFollowUp: z.number().int().nonnegative(),
  }),
  pricingRequests: z.array(salesPricingWaitDto),
  pricingRequestCount: z.number().int().nonnegative(),
  pricingRequestsTruncated: z.boolean(),
  queues: z.array(
    z.object({
      key: z.string().min(1),
      count: z.number().int().nonnegative(),
      oldestSince: instant.nullish(),
    }),
  ),
});
