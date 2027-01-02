/** Bản nào trong vòng mở được bản xem 2D / 3D: chỉ bản người duyệt đọc được — chờ duyệt kỹ thuật hoặc đã duyệt (12 BR-03). */
import { roundStateOf } from "./sales-selectors";

import type { DesignRoundState } from "@/constants";
import type { Design, ReviewRound, ReviewRoundDesign } from "./types";

export function isViewable(entry: ReviewRoundDesign): boolean {
  const state = roundStateOf(entry);
  return entry.design != null && (state === "PENDING_REVIEW" || state === "APPROVED");
}

export const viewableInRound = (round: Pick<ReviewRound, "designs">): Design[] =>
  round.designs.flatMap((entry) => (entry.design && isViewable(entry) ? [entry.design] : []));

/**
 * Đếm theo vị trí trong lượt (`roundState`, FE-02 §B6) nhìn từ Điều phối: còn chờ = bản Sale đã chuyển, đang
 * `PENDING_REVIEW`; bản còn ở bước Sale (`atSales`) chưa phải việc của Điều phối. `decided` = bản không còn chờ ai, gồm cả
 * bản khách đã rút (`withdrawn`), cùng nghĩa với `salesProgress`.
 */
export function roundProgress(round: Pick<ReviewRound, "designs">): {
  approved: number;
  returned: number;
  withdrawn: number;
  waiting: number;
  atSales: number;
  decided: number;
} {
  const count = (state: DesignRoundState) =>
    round.designs.filter((entry) => roundStateOf(entry) === state).length;
  const approved = count("APPROVED");
  const returned = count("RETURNED");
  const withdrawn = count("WITHDRAWN");
  return {
    approved,
    returned,
    withdrawn,
    waiting: count("PENDING_REVIEW"),
    atSales: count("SALES_REVIEW"),
    decided: approved + returned + withdrawn,
  };
}
