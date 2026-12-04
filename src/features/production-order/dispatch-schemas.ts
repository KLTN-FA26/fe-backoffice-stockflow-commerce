/** Phiếu gửi và các lần gửi mail (BE `ProductionOrderDispatchController`) — tách khỏi `schemas.ts`, nơi re-export. */

import { z } from "zod";

import { PRODUCER_CHANNELS } from "@/constants";
import { bePageSchema } from "@/lib/api/page-schema";

/** BE `DownloadLink` — link vài phút, không log. */
export const downloadLinkDto = z.object({ url: z.string(), expiresAt: z.string().nullish() });

/** BE `ProductionOrderMessageAttempt`. */
export const dispatchMessageDto = z.object({
  message: z.string(),
  status: z.string(),
  attemptedAt: z.string().nullish(),
  sentAt: z.string().nullish(),
  failure: z.string().nullish(),
  attemptNumber: z.number().int(),
  recipient: z.string().nullish(),
  generation: z.number().int(),
  /** Loại mail, mã ổn định BE: SENT | SAMPLE_APPROVED | STOPPED (chuỗi — loại mới không làm hỏng màn). */
  mailType: z.string().nullish(),
  /** BE thôi tự gửi lại lần này (lần cuối được phép, hoặc bị từ chối hẳn): phải gửi lại bằng tay. */
  gaveUp: z.boolean().nullish(),
  /** Lần tự gửi lại kế tiếp (lùi 1 phút / 10 phút / 1 giờ / 6 giờ); vắng khi không còn lịch. */
  nextAttemptAt: z.string().nullish(),
});

/** BE `ProductionOrderDispatch`: kênh, phiếu đã gửi (vắng khi chưa duyệt) và các lần gửi mail. */
export const dispatchDto = z.object({
  channel: z.enum(PRODUCER_CHANNELS),
  slip: z
    .object({ sha256: z.string(), sizeBytes: z.number().int(), createdAt: z.string() })
    .nullish(),
  messages: bePageSchema(dispatchMessageDto),
  /**
   * Lần gửi gần nhất của từng loại mail, không phân trang — nguồn của banner "đơn vị đã nhận chưa / hệ thống còn thử".
   * BE cũ không gửi → `mail-selectors` tính từ trang lịch sử đang có.
   */
  latest: z.array(dispatchMessageDto).nullish(),
});
