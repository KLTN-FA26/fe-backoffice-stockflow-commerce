/** Bản nào trong vòng mở được bản xem 2D / 3D: chỉ bản người duyệt đọc được — chờ duyệt kỹ thuật hoặc đã duyệt (12 BR-03). */
import { roundStateOf } from "./sales-selectors";

import type { Design, ReviewRound, ReviewRoundDesign } from "./types";

export function isViewable(entry: ReviewRoundDesign): boolean {
  const state = roundStateOf(entry);
  return entry.design != null && (state === "PENDING_REVIEW" || state === "APPROVED");
}

export const viewableInRound = (round: Pick<ReviewRound, "designs">): Design[] =>
  round.designs.flatMap((entry) => (entry.design && isViewable(entry) ? [entry.design] : []));
