/**
 * Thẻ "Giao thiếu N thùng" — vòng đời + action-gating + nhãn thuần (docs 17 §4.16 bước 70–73, §5.8; GT-18, GT-20, GT-43).
 *
 * Bảng "Chuyển tiếp cho phép" §5.8 sau GT-43 (hợp đồng API P8 §L1, 14/12/2026):
 * - Sent → Executed (Sale chọn hướng và thực hiện trong một lệnh), Answered (quá hạn — bớt chọn sẵn), Superseded (sửa kết
 *   quả, số thiếu đổi), Expired.
 * - Answered (bớt chọn sẵn: trong ngưỡng / quá hạn) → Executed (Sale bấm Thực hiện), Superseded, Expired.
 * - Executed, Superseded, Expired: cuối. Đã thực hiện là cuối cùng — không đổi hướng, không huỷ bớt (bỏ TT-9).
 * Thẻ không chặn release đợt sau (BR-40). UI-only — Backend phải re-check (SHORTFALL_CARD_NOT_ACTIONABLE,
 * @RequiresPermission).
 */

import {
  ORDER_PERMISSIONS,
  SHORTFALL_CHOICE_SOURCES,
  SHORTFALL_LABELS,
  SHORTFALL_REASON_LABELS,
} from "@/constants";

import type { PermissionCode } from "@/lib/auth";
import type { ShortfallCard, ShortfallCardStatus, ShortfallChoice } from "./shortfall-card-schemas";
import type { Order } from "./types";

export const SHORTFALL_TRANSITIONS: Readonly<
  Record<ShortfallCardStatus, readonly ShortfallCardStatus[]>
> = {
  SENT: ["EXECUTED", "ANSWERED", "SUPERSEDED", "EXPIRED"],
  ANSWERED: ["EXECUTED", "SUPERSEDED", "EXPIRED"],
  EXECUTED: [],
  SUPERSEDED: [],
  EXPIRED: [],
  UNKNOWN: [],
};

/** `choose`: thẻ SENT — Sale chọn hướng + thực hiện; `execute`: thẻ ANSWERED — thực hiện hướng đã chọn sẵn. */
export type ShortfallAction = "choose" | "execute";

type GatedCard = Pick<ShortfallCard, "status" | "choice" | "options">;

/**
 * GT-43 (hợp đồng API P8 §L1) — cùng một lệnh `/execution`, cùng quyền quyết của ca giao thất bại
 * (`sales-order-holds:UPDATE`); mọi Sale làm được, BE ghi "làm hộ" (BR-32):
 * - "Chọn hướng xử lý": thẻ `Sent` còn ít nhất một hướng `available`.
 * - "Thực hiện" (bước 73): thẻ `Answered`, đã có hướng (bớt chọn sẵn), và hướng đó còn làm được.
 * Không còn "Huỷ bớt" — đã thực hiện là cuối cùng.
 */
export function allowedShortfallActions(
  card: GatedCard,
  can: (code: PermissionCode) => boolean,
): ShortfallAction[] {
  if (!can(ORDER_PERMISSIONS.hold)) return [];
  if (card.status === "SENT") {
    return card.options.some((option) => option.available) ? ["choose"] : [];
  }
  const chosen = card.options.find((option) => option.choice === card.choice);
  if (
    card.status === "ANSWERED" &&
    card.choice !== null &&
    (chosen === undefined || chosen.available)
  ) {
    return ["execute"];
  }
  return [];
}

/**
 * Thân lệnh `/execution` (P8 §L1): thẻ SENT gửi `choice` (+ `targetBatchId` = `options[].targetBatchId` khi giao bù kèm đợt
 * sau); thẻ ANSWERED chỉ gửi `version` (thực hiện như đã chọn).
 */
export function shortfallExecutionRequest(
  card: Pick<ShortfallCard, "status" | "options" | "version">,
  choice: ShortfallChoice | null,
): { version: number | null; choice?: ShortfallChoice; targetBatchId?: string } {
  if (card.status !== "SENT" || choice === null) return { version: card.version };
  const option = card.options.find((entry) => entry.choice === choice);
  const targetBatchId =
    choice === "MAKE_UP_WITH_NEXT_BATCH" ? (option?.targetBatchId ?? undefined) : undefined;
  return { version: card.version, choice, ...(targetBatchId ? { targetBatchId } : {}) };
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

/** Câu ngưỡng (bước 70): hợp đồng cũ không áp (GT-27); không có dung sai → Sale chọn (GT-43). */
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
 * P7c: tiến độ giao bù đã thực hiện chưa có shipment giao bù — chờ kho xuất kho (cùng đợt `makeUpTravelsWithBatchSeq`, hoặc
 * chuyến riêng), hoặc đã xuất kho lúc `makeUpReleasedAt` và chờ bàn giao. null khi không phải giao bù / đã có shipment.
 * `releasedAt` đã định dạng sẵn (giờ Việt Nam) do nơi gọi truyền vào.
 */
export function makeUpProgressText(
  card: Pick<
    ShortfallCard,
    "status" | "choice" | "makeUpShipmentId" | "makeUpTravelsWithBatchSeq" | "makeUpReleasedAt"
  >,
  releasedAt: string | null,
): string | null {
  if (!makeUpPending(card)) return null;
  const P = SHORTFALL_LABELS.makeUpProgress;
  if (card.makeUpReleasedAt && releasedAt) return P.released(releasedAt);
  return card.makeUpTravelsWithBatchSeq !== null
    ? P.waitingWithBatch(card.makeUpTravelsWithBatchSeq)
    : P.waitingAlone;
}

const NOTHING_LEFT_TO_DELIVER: readonly Order["status"][] = [
  "Delivered",
  "Return Requested",
  "Returned",
  "Refunded",
  "Partially Refunded",
  "Completed",
  "Cancelled",
  "Closed",
];

/**
 * Đơn còn hàng phải giao. Đơn không còn thì giao bù chưa bàn giao đã huỷ cùng phần còn lại (docs 17 §5.8; BE
 * `cancelMakeUpsForClosure`), mà thẻ vẫn ghi đã thực hiện: không còn gì để chờ hay để lập đơn sản xuất.
 */
export const orderStillDelivers = (order: Pick<Order, "status">): boolean =>
  !NOTHING_LEFT_TO_DELIVER.includes(order.status);

/** Giao bù đã thực hiện nhưng chưa có shipment giao bù (`makeUpShipmentId` null). */
export function makeUpPending(
  card: Pick<ShortfallCard, "status" | "choice" | "makeUpShipmentId">,
): boolean {
  return (
    card.status === "EXECUTED" &&
    (card.choice === "MAKE_UP_WITH_NEXT_BATCH" || card.choice === "MAKE_UP_SEPARATE") &&
    card.makeUpShipmentId === null
  );
}
