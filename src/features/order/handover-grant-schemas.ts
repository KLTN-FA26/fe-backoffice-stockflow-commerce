/**
 * Cho giao trước khi trả (accounting plan K5) — ô lý do của Sale (ô ghi chú của `OrderReasonDialog`). BE
 * `HandoverGrantController.GrantRequest`: `@NotBlank @Size(max = 500)`; BE kiểm lại.
 */

import { z } from "zod";

import { HANDOVER_GRANT_LABELS as L } from "@/constants/labels-order";
import { HANDOVER_GRANT_REASON_MAX } from "@/constants/payment";

export const handoverGrantReasonSchema = z.object({
  note: z
    .string()
    .trim()
    .min(1, L.reasonRequired)
    .max(HANDOVER_GRANT_REASON_MAX, L.reasonMax(HANDOVER_GRANT_REASON_MAX)),
});
