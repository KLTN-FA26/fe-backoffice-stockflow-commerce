/**
 * Selector thuần của bước Nhân viên Sale xem trước (FE-01 §3.1, FE-02 §B6). Màn lượt hiện `roundState`, không hiện
 * `design.status` (bản có thể đã sang lượt sau).
 */

import { DESIGN_FORWARD_ERROR_LABELS, DESIGN_SALES_REVIEW_LABELS } from "@/constants";

import type { DesignRoundState } from "@/constants";
import type { DesignPrint, ReviewRound, ReviewRoundDesign } from "./types";

/** Mỗi lần chuyển duyệt tối đa 20 bản (BE `ForwardRequest @Size(max = 20)`). */
export const SALES_FORWARD_BATCH_MAX = 20;

/**
 * Vị trí của bản trong lượt. BE luôn gửi `roundState`; lượt cũ (trước bước Sale) không có → suy từ kết quả: có
 * `outcome` thì theo nó, Sale đã chuyển thì đang chờ duyệt kỹ thuật, còn lại theo trạng thái hiện tại của bản.
 */
export function roundStateOf(entry: ReviewRoundDesign): DesignRoundState | null {
  if (entry.roundState) return entry.roundState;
  if (entry.outcome) return entry.outcome;
  if (entry.salesOutcome === "RETURNED") return "RETURNED";
  if (entry.salesOutcome === "FORWARDED") return "PENDING_REVIEW";
  const status = entry.design?.status;
  return status === "SALES_REVIEW" || status === "PENDING_REVIEW" ? status : null;
}

/** Đếm bản theo vị trí trong lượt — cột "Còn chờ / đã quyết" của hàng đợi Sale và khung hồ sơ lượt. */
export function salesProgress(round: Pick<ReviewRound, "designs">): {
  waiting: number;
  forwarded: number;
  returned: number;
  withdrawn: number;
  decided: number;
} {
  const count = (states: readonly DesignRoundState[]) =>
    round.designs.filter((entry) => {
      const state = roundStateOf(entry);
      return state != null && states.includes(state);
    }).length;
  const waiting = count(["SALES_REVIEW"]);
  return {
    waiting,
    forwarded: count(["PENDING_REVIEW", "APPROVED"]),
    returned: count(["RETURNED"]),
    withdrawn: count(["WITHDRAWN"]),
    decided: round.designs.length - waiting,
  };
}

/**
 * Sale không còn gì để xem trong lượt. Lượt chỉ đóng (`closedAt`) khi Điều phối quyết xong các bản đã chuyển, nên ở màn
 * của Sale "đang chờ" phải xét số bản còn chờ Sale — cùng nghĩa với bộ lọc WAITING / DECIDED của BE.
 */
export function salesDone(round: Pick<ReviewRound, "designs" | "closedAt">): boolean {
  return round.closedAt != null || salesProgress(round).waiting === 0;
}

/** "2 chờ xem · 1 đã chuyển · 1 khách đã rút": only the outcomes that have a design, for the head of the round's table. */
export function salesProgressText(round: Pick<ReviewRound, "designs">): string {
  const progress = salesProgress(round);
  return (["waiting", "forwarded", "returned", "withdrawn"] as const)
    .filter((key) => progress[key] > 0)
    .map((key) => DESIGN_SALES_REVIEW_LABELS.progress[key](progress[key]))
    .join(" · ");
}

/** Bản còn chờ Sale ở đúng `version` đang hiển thị — body "Chuyển tất cả". */
export function forwardableInRound(
  round: Pick<ReviewRound, "designs">,
): { id: string; version: number }[] {
  return round.designs.flatMap(({ designId, design, ...entry }) =>
    design && roundStateOf({ designId, design, ...entry }) === "SALES_REVIEW"
      ? [{ id: designId, version: design.version }]
      : [],
  );
}

/** "2/3" (số màu đếm / giới hạn của cách in); thiếu số nào thì "—" ở chỗ đó. */
export function colourText(print: DesignPrint | null | undefined): string {
  if (!print) return "—";
  const counted = print.countedColours ?? "—";
  return print.maxColours == null ? String(counted) : `${counted}/${print.maxColours}`;
}

/** Số màu đếm vượt giới hạn của cách in. */
export function overColourLimit(print: DesignPrint | null | undefined): boolean {
  return (
    print?.countedColours != null &&
    print.maxColours != null &&
    print.countedColours > print.maxColours
  );
}

/** Lý do một bản không chuyển được: mã có câu tiếng Việt thì dùng câu đó, không thì câu BE trả, không có nữa thì `fallback`. */
export function forwardOutcomeMessage(
  outcome: { errorCode?: string | null; message?: string | null },
  fallback: string,
): string {
  const translated = outcome.errorCode ? DESIGN_FORWARD_ERROR_LABELS[outcome.errorCode] : undefined;
  return translated ?? outcome.message ?? fallback;
}
