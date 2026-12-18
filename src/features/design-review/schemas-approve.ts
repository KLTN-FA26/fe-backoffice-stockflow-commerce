/**
 * Xác nhận thông tin in khi Điều phối duyệt (FE-02 §B8 `DecisionRequest`, FE-01 luật 21) — gương BE
 * `DesignSnapshotPrint.confirmed`:
 *  - số màu: trống = số máy đếm, hoặc số máy đo ảnh ước tính khi lớn hơn (`colourEstimate`, gửi tường minh vì BE để
 *    trống thì lấy số đếm theo lời khai); không nhỏ hơn số máy đếm, tối đa 12;
 *  - số bản: trống = BE tự tính; từ max(số màu, 1) đến số màu + 2 (tối đa 14);
 *  - vượt giới hạn: chính sách `BLOCK` → không duyệt được (409 `DESIGN_COLOUR_COUNT_EXCEEDED`); `REVIEW` → bắt buộc lý do
 *    (≤ 500); không vượt mà gửi lý do → BE từ chối, nên ô lý do chỉ hiện và chỉ gửi khi vượt.
 * Ô số để chuỗi (react-hook-form giữ đúng điều người dùng gõ); `toApproveConfirm` đổi sang số trước khi gửi.
 */

import { z } from "zod";

import { DESIGN_APPROVE_LIMITS as LIMITS, DESIGN_PRINT_INFO_LABELS as P } from "@/constants";

import { colourEstimate } from "./colour-readings";

import type { DesignPrint } from "./types";

export const approvePrintFieldsSchema = z.object({
  colourCount: z.string(),
  plateCount: z.string(),
  overLimitReason: z.string(),
});
export type ApprovePrintFields = z.infer<typeof approvePrintFieldsSchema>;

export interface ApproveConfirm {
  colourCount?: number;
  plateCount?: number;
  overLimitReason?: string;
}

const wholeOrNull = (text: string): number | null | "invalid" => {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isInteger(value) ? value : "invalid";
};

/** Số màu đang áp (gõ hoặc máy đếm) và có vượt giới hạn của lựa chọn in không. */
export function confirmState(print: DesignPrint | null | undefined, fields: ApprovePrintFields) {
  const counted = print?.countedColours ?? null;
  // Máy đo ảnh ước tính nhiều màu hơn lời khai → ô trống lấy số đo, không chốt theo số khách chọn.
  const suggested = counted == null ? null : colourEstimate(print);
  const typed = wholeOrNull(fields.colourCount);
  const colours = typeof typed === "number" ? typed : (suggested ?? counted);
  const max = print?.maxColours ?? null;
  const over = colours != null && max != null && colours > max;
  return { counted, suggested, colours, max, over, policy: print?.overLimitPolicy ?? null };
}

/** Kiểm các ô xác nhận theo luật BE; trả lỗi theo ô (rỗng = hợp lệ). Bản chưa có cách in → không kiểm gì. */
export function approvePrintIssues(
  print: DesignPrint | null | undefined,
  fields: ApprovePrintFields,
): Partial<Record<keyof ApprovePrintFields, string>> {
  const { counted, colours, max, over, policy } = confirmState(print, fields);
  if (counted == null) return {};
  const issues: Partial<Record<keyof ApprovePrintFields, string>> = {};
  const typed = wholeOrNull(fields.colourCount);
  if (
    typed === "invalid" ||
    (typeof typed === "number" && (typed < counted || typed > LIMITS.coloursMax))
  )
    issues.colourCount = P.colourRange(counted);
  else if (over && policy !== "REVIEW" && colours != null && max != null)
    issues.colourCount = P.blocked(colours, max);
  const plates = wholeOrNull(fields.plateCount);
  if (colours != null && plates !== null) {
    const min = Math.max(colours, 1);
    const top = Math.min(colours + 2, LIMITS.platesMax);
    if (plates === "invalid" || plates < min || plates > top)
      issues.plateCount = P.plateRange(min, top);
  }
  const reason = fields.overLimitReason.trim();
  if (over && policy === "REVIEW" && !reason) issues.overLimitReason = P.reasonRequired;
  else if (reason.length > LIMITS.reasonMax)
    issues.overLimitReason = P.reasonTooLong(LIMITS.reasonMax);
  return issues;
}

/** Phần xác nhận gửi kèm khi duyệt: chỉ trường đã gõ; lý do chỉ khi thật sự vượt (BE từ chối lý do khi không vượt). */
export function toApproveConfirm(
  print: DesignPrint | null | undefined,
  fields: ApprovePrintFields,
): ApproveConfirm {
  const { over, suggested } = confirmState(print, fields);
  const typed = wholeOrNull(fields.colourCount);
  const colours = typeof typed === "number" ? typed : suggested;
  const plates = wholeOrNull(fields.plateCount);
  const reason = fields.overLimitReason.trim();
  return {
    ...(typeof colours === "number" ? { colourCount: colours } : {}),
    ...(typeof plates === "number" ? { plateCount: plates } : {}),
    ...(over && reason ? { overLimitReason: reason } : {}),
  };
}
