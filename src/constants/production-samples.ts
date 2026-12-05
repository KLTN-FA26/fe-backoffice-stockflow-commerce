/**
 * Mẫu in duyệt theo từng SKU (quyết định D137, 2026-12-03; kltn-docs 17 §4.3 bước 9, BR-24; 13 BR-13) và hàng chờ việc
 * mẫu in của Điều phối sản xuất. Giá trị chép nguyên văn từ BE `ProductionSampleRoundController.LineStateResponse`,
 * `ProductionSampleService.QueueState`, `ProductionOrderDispatchController.MessageResponse#mailType`.
 */

/** Một SKU của Đơn sản xuất đang ở đâu với mẫu in (BE `SampleLineState.state`). */
export const SAMPLE_LINE_STATES = [
  "APPROVED",
  "PENDING",
  "REPRINT_REQUESTED",
  "NOT_SHOWN",
] as const;
export type SampleLineState = (typeof SAMPLE_LINE_STATES)[number];

/** Các ngăn việc của hàng chờ (BE `QueueState`), theo thứ tự tab (sau "Tất cả"). */
export const SAMPLE_QUEUE_STATES = [
  "NEEDS_ROUND",
  "NEEDS_MEDIA",
  "AWAITING_CUSTOMER",
  "REPRINT_REQUESTED",
] as const;
export type SampleQueueState = (typeof SAMPLE_QUEUE_STATES)[number];

/**
 * Ngăn "Tất cả" của hàng chờ: mọi trạng thái trong một danh sách (mọi danh sách mở ở "Tất cả"). Không phải giá trị BE —
 * chọn "Tất cả" thì FE không gửi `state` (BE `ProductionSampleService.queue`: `state` null = mọi trạng thái).
 */
export const SAMPLE_QUEUE_ALL = "ALL" as const;
export const SAMPLE_QUEUE_TABS = [SAMPLE_QUEUE_ALL, ...SAMPLE_QUEUE_STATES] as const;
export type SampleQueueTab = (typeof SAMPLE_QUEUE_TABS)[number];

/** Loại mail gửi đơn vị sản xuất — mã ổn định BE (`mailType`), thay cho mã mẫu thư (`message`). */
export const PRODUCTION_MAIL_TYPES = {
  sent: "SENT",
  sampleApproved: "SAMPLE_APPROVED",
  stopped: "STOPPED",
} as const;

export const SAMPLE_QUEUE = {
  /** Chờ khách quá chừng này ngày thì tô cảnh báo (yêu cầu điều phối 2026-12-04: "highlight > 2 days"). */
  longWaitDays: 2,
} as const;

/** Endpoint BE `ProductionSampleQueueController` (production-orders:READ; lọc đơn vị cần production-dispatch:READ). */
export const PRODUCTION_SAMPLE_API = {
  queue: "/production-orders/sample-queue",
} as const;
