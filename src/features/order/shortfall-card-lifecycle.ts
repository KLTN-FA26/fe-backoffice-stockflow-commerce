/**
 * Thẻ "Giao thiếu N thùng" — vòng đời + action-gating + nhãn thuần (docs 17 §4.16 bước 70–73, §5.8; GT-18, GT-20, TT-9).
 *
 * Bảng "Chuyển tiếp cho phép" §5.8:
 * - Sent → Answered (khách chọn, hoặc quá hạn — bớt chọn sẵn), Superseded (sửa kết quả, số thiếu đổi), Expired.
 * - Answered → Executed (Sale bấm Thực hiện), Superseded, Expired.
 * - Executed, Superseded, Expired: cuối.
 * Sale chỉ "Thực hiện" thẻ `Answered`, và "Huỷ bớt" phần đã bớt của thẻ `Executed` (TT-9). Thẻ không chặn release đợt sau
 * (BR-40). UI-only — Backend phải re-check (SHORTFALL_CARD_NOT_ACTIONABLE, @RequiresPermission).
 */

import {
  ORDER_PERMISSIONS,
  SHORTFALL_CHOICE_SOURCES,
  SHORTFALL_LABELS,
  SHORTFALL_REASON_LABELS,
} from "@/constants";

import type { PermissionCode } from "@/lib/auth";
import type { ShortfallCard, ShortfallCardStatus, ShortfallChoice } from "./shortfall-card-schemas";

export const SHORTFALL_TRANSITIONS: Readonly<
  Record<ShortfallCardStatus, readonly ShortfallCardStatus[]>
> = {
  SENT: ["ANSWERED", "SUPERSEDED", "EXPIRED"],
  ANSWERED: ["EXECUTED", "SUPERSEDED", "EXPIRED"],
  EXECUTED: [],
  SUPERSEDED: [],
  EXPIRED: [],
  UNKNOWN: [],
};

export type ShortfallAction = "execute" | "reverse";

type GatedCard = Pick<
  ShortfallCard,
  "status" | "choice" | "options" | "reductionId" | "reductionReversedAt"
>;

/**
 * - "Thực hiện" (bước 73): thẻ `Answered`, đã có hướng, và hướng đó còn làm được (giao bù kèm đợt sau mất khi đợt sau vừa
 *   release — bước 72).
 * - "Huỷ bớt" (TT-9): thẻ đã thực hiện bằng bớt, bản ghi bớt chưa huỷ.
 * Cùng quyền quyết của ca giao thất bại (`sales-order-holds:UPDATE`); mọi Sale làm được, BE ghi "làm hộ" (BR-32).
 */
export function allowedShortfallActions(
  card: GatedCard,
  can: (code: PermissionCode) => boolean,
): ShortfallAction[] {
  if (!can(ORDER_PERMISSIONS.hold)) return [];
  const actions: ShortfallAction[] = [];
  const chosen = card.options.find((option) => option.choice === card.choice);
  if (
    SHORTFALL_TRANSITIONS[card.status].includes("EXECUTED") &&
    card.choice !== null &&
    (chosen === undefined || chosen.available)
  ) {
    actions.push("execute");
  }
  if (
    card.status === "EXECUTED" &&
    card.choice === "REDUCE" &&
    card.reductionId !== null &&
    card.reductionReversedAt === null
  ) {
    actions.push("reverse");
  }
  return actions;
}

/** Nhãn hướng (giao bù kèm đợt N có số đợt nếu BE trả). */
export function shortfallChoiceLabel(choice: ShortfallChoice, targetBatchSeq: number | null) {
  return choice === "MAKE_UP_WITH_NEXT_BATCH"
    ? SHORTFALL_LABELS.choices.MAKE_UP_WITH_NEXT_BATCH(targetBatchSeq)
    : SHORTFALL_LABELS.choices[choice]();
}

/** Nhãn hướng đã chọn của thẻ, lấy số đợt từ lựa chọn tương ứng. */
export function chosenLabel(card: Pick<ShortfallCard, "choice" | "options">): string | null {
  if (card.choice === null) return null;
  const option = card.options.find((entry) => entry.choice === card.choice);
  return shortfallChoiceLabel(card.choice, option?.targetBatchSeq ?? null);
}

/** Câu ngưỡng (bước 70): hợp đồng cũ không áp (GT-27); không có dung sai → khách chọn. */
export function thresholdText(
  card: Pick<
    ShortfallCard,
    "legacyContract" | "thresholdPercent" | "thresholdCartons" | "aboveThreshold"
  >,
): string {
  const T = SHORTFALL_LABELS.threshold;
  if (card.legacyContract) return T.legacy;
  if (card.thresholdPercent === null || card.thresholdCartons === null) return T.none;
  return card.aboveThreshold
    ? T.above(card.thresholdPercent, card.thresholdCartons)
    : T.under(card.thresholdPercent, card.thresholdCartons);
}

/** Nguồn hướng — mã lạ bỏ qua. */
export function choiceSourceLabel(source: string | null): string | null {
  if (!source || !(SHORTFALL_CHOICE_SOURCES as readonly string[]).includes(source)) return null;
  return SHORTFALL_LABELS.sources[source] ?? null;
}

/** Lý do thiếu (09 BR-52, BR-53) → chữ; mã lạ giữ nguyên. */
export const shortfallReasonLabel = (code: string) => SHORTFALL_REASON_LABELS[code] ?? code;

/** Đơn có thể có thẻ: có shipment `Delivered with Exceptions` (thẻ tự lập từ kết quả giao — GT-28). */
export function mayHaveShortfallCards(order: {
  shipments: readonly { status: string }[];
}): boolean {
  return order.shipments.some((shipment) => shipment.status === "DELIVERED_WITH_EXCEPTIONS");
}

/**
 * Giao bù đã thực hiện nhưng chưa có shipment giao bù (BE P7c chưa làm — `makeUpShipmentId` null): nói rõ "chờ tạo lô
 * giao bù" thay vì im lặng.
 */
export function makeUpPending(
  card: Pick<ShortfallCard, "status" | "choice" | "makeUpShipmentId">,
): boolean {
  return (
    card.status === "EXECUTED" &&
    (card.choice === "MAKE_UP_WITH_NEXT_BATCH" || card.choice === "MAKE_UP_SEPARATE") &&
    card.makeUpShipmentId === null
  );
}
