/**
 * Tiến độ đơn của khách — DTO của BE `GET /api/v1/production-progress` (HOP-DONG-API-1 §C-G G-1), parse một lần ở
 * `api.ts`, đối chiếu với `order/internal/service/ProductionProgressService.ProgressRow`. BE bật
 * `default-property-inclusion: non_null` nên trường có thể null bị bỏ khỏi JSON → `.nullish()`; kiểu nguyên thuỷ và danh
 * sách (`late`, `lines`, `alerts`, số thùng) luôn có → bắt buộc, để BE đổi tên thì parse lỗi chứ không hiện sai.
 * Mã trạng thái / loại cảnh báo giữ là chuỗi (BE thêm mã mới không làm hỏng cả trang); màn tra nhãn và rơi về mã.
 * Không có — và không được có — đơn vị sản xuất, phiếu, sức chứa hay ghi chú nhận đơn (QUYET-DINH B6).
 */

import { z } from "zod";

import { DELAY_ALERT_TYPES } from "@/constants";
import { SAMPLE_ROUND_STATES } from "@/constants/labels-order-progress";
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

/** Ảnh / video của vòng mẫu (BE `ProductionProgressService.SampleMedia`) — byte xem qua link `view-url`, không có ở đây. */
export const progressSampleMediaDto = z.object({
  id: z.string(),
  fileName: z.string(),
  contentType: z.string(),
  sizeBytes: z.number().int(),
  video: z.boolean(),
  uploadedAt: z.string(),
});

/**
 * Vòng mẫu in mới nhất của Đơn sản xuất của đợt, đang chờ hay đã trả lời (BE `LatestSampleRound`, KE-HOACH §2.4: Sale
 * giữ ảnh mẫu và câu trả lời của khách trong tầm mắt). `state` lạ → `UNKNOWN`; ghi chú của khách chỉ có khi khách yêu
 * cầu in lại.
 */
export const latestSampleRoundDto = z.object({
  id: z.string(),
  roundNo: z.number().int(),
  state: z.union([z.enum(SAMPLE_ROUND_STATES), z.string().transform(() => "UNKNOWN" as const)]),
  openedAt: z.string(),
  physicalSampleSentOn: z.string().nullish(),
  answeredAt: z.string().nullish(),
  customerNote: z.string().nullish(),
  media: z.array(progressSampleMediaDto),
});

/** BE `ProductionSampleRoundController.view` → `LinkResponse(url, expiresAt)`: link xem vài phút, không lưu. */
export const sampleMediaLinkDto = z.object({ url: z.string(), expiresAt: z.string().nullish() });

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
  late: z.boolean(),
  shippingWarehouseId: z.string().nullish(),
  shippingWarehouseName: z.string().nullish(),
  lines: z.array(progressLineDto),
  productionOrder: productionOrderProgressDto.nullish(),
  sampleRound: sampleRoundWaitingDto.nullish(),
  alerts: z.array(progressAlertDto),
  /** Vắng khi đợt chưa có Đơn sản xuất hoặc chưa mở vòng mẫu nào. */
  latestSampleRound: latestSampleRoundDto.nullish(),
});

/** BE `ProductionProgressResponse`: trang các đợt + số đơn khác nhau của MỌI dòng khớp (không chỉ trang này). */
export const productionProgressDto = z.object({
  rows: bePageSchema(progressRowDto),
  orderCount: z.number().int().nonnegative(),
});
