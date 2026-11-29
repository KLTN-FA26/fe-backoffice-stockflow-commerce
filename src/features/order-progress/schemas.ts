/**
 * Tiến độ đơn của khách — DTO của BE `GET /api/v1/production-progress` (HOP-DONG-API-1 §C-G G-1), parse một lần ở
 * `api.ts`. BE bật `default-property-inclusion: non_null` nên mọi trường có thể null bị bỏ khỏi JSON → `.nullish()`.
 * Mã trạng thái / loại cảnh báo giữ là chuỗi (BE thêm mã mới không làm hỏng cả trang); màn tra nhãn và rơi về mã.
 * Không có — và không được có — đơn vị sản xuất, phiếu, sức chứa hay ghi chú nhận đơn (QUYET-DINH B6).
 */

import { z } from "zod";

import { DELAY_ALERT_TYPES } from "@/constants";
import { bePageSchema } from "@/lib/api/page-schema";

/** Dòng hàng của đợt: thùng cần và thùng đã giữ ở kho xuất. */
export const progressLineDto = z.object({
  orderLineId: z.string(),
  sku: z.string(),
  cartons: z.number().int(),
  heldCartons: z.number().int(),
});

/** Đơn sản xuất phủ đợt giao (vắng khi đợt không cần sản xuất). */
export const productionOrderProgressDto = z.object({
  id: z.string(),
  code: z.string(),
  status: z.string(),
  needByDate: z.string(),
  expectedCompletionDate: z.string().nullish(),
  cartons: z.number().int(),
  receivedCartons: z.number().int(),
});

/** Vòng mẫu đang chờ khách duyệt (vắng khi không có vòng nào chờ). */
export const sampleRoundWaitingDto = z.object({
  roundNo: z.number().int(),
  openedAt: z.string(),
  freeRounds: z.number().int(),
  countedRounds: z.number().int(),
  freeRoundsExceeded: z.boolean(),
});

/** Cờ trễ đang mở của đợt; mã lạ → `UNKNOWN` (màn bỏ qua). */
export const progressAlertDto = z.object({
  type: z.union([z.enum(DELAY_ALERT_TYPES), z.string().transform(() => "UNKNOWN" as const)]),
  since: z.string(),
});

/** BE `ProgressRow` — một đợt giao của một đơn. */
export const progressRowDto = z.object({
  orderId: z.string(),
  orderNumber: z.string(),
  orderStatus: z.string(),
  customerId: z.string(),
  customerCode: z.string().nullish(),
  customerName: z.string().nullish(),
  /** Sale đang phụ trách khách hôm nay; vắng khi khách chưa có ai. */
  salesOwnerId: z.string().nullish(),
  salesOwnerName: z.string().nullish(),
  batchId: z.string(),
  batchSeq: z.number().int(),
  /** Cửa sổ giao đang có hiệu lực của đợt. */
  windowStart: z.string().nullish(),
  windowEnd: z.string().nullish(),
  batchState: z.string(),
  late: z.boolean().default(false),
  shippingWarehouseId: z.string().nullish(),
  shippingWarehouseName: z.string().nullish(),
  lines: z.array(progressLineDto).default([]),
  productionOrder: productionOrderProgressDto.nullish(),
  sampleRound: sampleRoundWaitingDto.nullish(),
  alerts: z.array(progressAlertDto).default([]),
});

/** BE `ProductionProgressResponse`: trang các đợt + số đơn khác nhau của MỌI dòng khớp (không chỉ trang này). */
export const productionProgressDto = z.object({
  rows: bePageSchema(progressRowDto),
  orderCount: z.number().int().nonnegative(),
});
