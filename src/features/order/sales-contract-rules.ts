/**
 * Hợp đồng — vòng đời + kiểm tra thuần (docs 14 §4.3, §5; BE `SalesContractStatus`, origin/develop 438fe6fb):
 *   (chưa có / CANCELLED) + đơn DRAFT → lập; DRAFT → sửa, gửi, huỷ; SENT → ghi nhận đã ký, huỷ;
 *   SIGNED / COMPLETED / LIQUIDATED (thanh lý, WF-05 Q-6): chỉ xem, tải bản đã gửi / đã ký. Huỷ đưa đơn về DRAFT để
 *   lập lại. Trạng thái lạ (UNKNOWN): không thao tác.
 * UI-only — Backend phải re-check (quyền sales-contracts CREATE / UPDATE / APPROVE).
 */

import { CONTRACT_SCHEDULE_LABELS } from "@/constants/labels-contract-schedule";

import { DEFAULT_ON_SIGNING_DUE_DAYS } from "./sales-contract-form";

import type { ContractFormValues } from "./sales-contract-form";
import type { SalesContract } from "./sales-contract-schemas";
import type { ContractCreditReviewView } from "./sales-contract-schemas";
import type { Order } from "./types";

export {
  CONTRACT_TRANSITIONS,
  allowedContractActions,
  OWNER_GATED_CONTRACT_ACTIONS,
  isOwnerGatedContractAction,
  contractPapers,
} from "./sales-contract-lifecycle";
export type { ContractAction } from "./sales-contract-lifecycle";

export interface CartonGap {
  orderLineId: string;
  sku: string;
  ordered: number;
  scheduled: number;
  /** scheduled − ordered: âm = còn thiếu, dương = dư. */
  diff: number;
}

/** F-04.2: với mỗi dòng đơn, Σ thùng các đợt giao phải bằng số thùng của dòng. */
export function cartonGaps(
  lines: readonly Pick<Order["lines"][number], "lineId" | "sku" | "cartons">[],
  schedule: ContractFormValues["deliverySchedule"],
): CartonGap[] {
  return lines.map((line) => {
    const scheduled = schedule.reduce(
      (sum, batch) =>
        sum +
        (Number(batch.lines.find((entry) => entry.orderLineId === line.lineId)?.cartons) || 0),
      0,
    );
    const ordered = line.cartons ?? 0;
    return {
      orderLineId: line.lineId,
      sku: line.sku,
      ordered,
      scheduled,
      diff: scheduled - ordered,
    };
  });
}

/**
 * "Còn thiếu n" của phần Lịch giao theo các ô ĐANG SỬA (chưa lưu): mỗi đợt chưa có ngày hoặc ngày đã qua, mỗi đợt không
 * có thùng nào, mỗi dòng đơn mà Σ thùng các đợt lệch số thùng dòng — đúng những điều gửi / lưu bị BE từ chối
 * (`ContractTerms.windowErrors`, `schedule`: batchEmpty, cartonsMismatch). Câu trả lời `send-readiness` của BE là về bản
 * đã lưu, nên không nói được gì về một đợt vừa thêm.
 */
export function scheduleMissing(
  lines: readonly Pick<Order["lines"][number], "lineId" | "sku" | "cartons">[],
  schedule: ContractFormValues["deliverySchedule"],
  today: string,
): number {
  const batches = schedule.reduce(
    (count, batch) =>
      count +
      (!batch.windowStart || !batch.windowEnd || batch.windowStart < today ? 1 : 0) +
      (batch.lines.some((line) => Number(line.cartons) > 0) ? 0 : 1),
    0,
  );
  return batches + cartonGaps(lines, schedule).filter((gap) => gap.diff !== 0).length;
}

/**
 * Quy tắc ra hạn của một đợt thanh toán, viết thành câu (BO-UX-26 / BO-UX-28): số ngày là số ngày SAU MỐC, không phải
 * một ngày trong tháng. ON_SIGNING trống số ngày → 3 ngày (BE-13); AFTER_DELIVERY trống → theo hạn tín dụng của khách;
 * BEFORE_DELIVERY không có số ngày (phải trả trước khi hàng rời kho, 15 BR-08).
 */
export function dueRuleText(entry: {
  milestone: string;
  dueDays?: string | number | null;
  deliveryBatchSeq?: string | number | null;
}): string {
  const days = entry.dueDays === "" || entry.dueDays == null ? null : Number(entry.dueDays);
  const batch =
    entry.deliveryBatchSeq === "" || entry.deliveryBatchSeq == null
      ? null
      : Number(entry.deliveryBatchSeq);
  const labels = CONTRACT_SCHEDULE_LABELS.due;
  switch (entry.milestone) {
    case "ON_SIGNING":
      return labels.signing(days ?? DEFAULT_ON_SIGNING_DUE_DAYS);
    case "BEFORE_DELIVERY":
      return labels.beforeDelivery(batch);
    case "AFTER_DELIVERY":
      return labels.afterDelivery(batch, days);
    default:
      return days != null ? labels.milestone(days) : "";
  }
}

/** Một đợt thanh toán quy ra tiền (xem trước; % quy theo tổng có thuế, phần lẻ BE dồn đợt cuối). */
export function planEntryAmount(
  entry: Pick<ContractFormValues["paymentPlan"][number], "mode" | "value">,
  totalWithTax: number,
): number {
  const value = Number(entry.value) || 0;
  return entry.mode === "percent" ? Math.round((totalWithTax * value) / 100) : value;
}

/** Tổng các đợt thanh toán quy ra tiền (xem trước; % quy theo tổng có thuế, phần lẻ BE dồn đợt cuối). */
export function planTotal(plan: ContractFormValues["paymentPlan"], totalWithTax: number): number {
  return plan.reduce((sum, entry) => sum + planEntryAmount(entry, totalWithTax), 0);
}

/**
 * Phần hợp đồng này trả sau giao — đúng số BE dùng để kiểm hạn mức khi gửi (`SalesContractService.creditCheck`: tổng
 * các đợt mốc AFTER_DELIVERY; 15 BR-10, BR-11). 0 = lịch không xin công nợ, BE không kiểm.
 */
export function planDeferredAmount(
  plan: ContractFormValues["paymentPlan"],
  totalWithTax: number,
): number {
  return planTotal(
    plan.filter((entry) => entry.milestone === "AFTER_DELIVERY"),
    totalWithTax,
  );
}

/** Thông báo cảnh báo tín dụng (15 BR-11) theo `outcome` của BE. */
export function creditWarningText(
  warning: NonNullable<SalesContract["creditWarning"]>,
  format: (amount: number) => string,
): string {
  // 15 BR-11 (BE PR #486): gửi lúc này không tới khách ngay mà phải chờ Kế toán duyệt tín dụng trước.
  if (warning.outcome === "OVERDUE") return "Khách quá hạn · chờ Kế toán duyệt";
  return CONTRACT_SCHEDULE_LABELS.credit.detail(
    format(warning.afterDelivery ?? 0),
    format(warning.exposure ?? 0),
    format(warning.creditLimit ?? 0),
  );
}

/** Vì sao hợp đồng phải chờ Kế toán (BE `checkOutcome`, số liệu tại lúc gửi duyệt). */
export function creditReviewReasonText(
  review: Pick<
    ContractCreditReviewView,
    "checkOutcome" | "creditLimit" | "exposure" | "afterDelivery" | "overdueAmount"
  >,
  format: (amount: number) => string,
): string {
  if (review.checkOutcome === "OVERDUE")
    return `Khách đang có khoản quá hạn (${format(review.overdueAmount ?? 0)}).`;
  return `Phần trả sau giao (${format(review.afterDelivery ?? 0)}) cộng dư nợ (${format(review.exposure ?? 0)}) vượt hạn mức (${format(review.creditLimit ?? 0)}).`;
}

const FIELD_NAMES: Readonly<Record<string, string>> = {
  windowStart: "Từ ngày",
  windowEnd: "Đến ngày",
  cartons: "Số thùng",
  amount: "Số tiền",
  percent: "Tỷ lệ %",
  name: "Tên đợt",
  milestone: "Mốc",
  dueDays: "Số ngày",
  deliveryBatchSeq: "Đợt giao gắn kèm",
};

/**
 * Tên dễ đọc của một `fieldErrors[].field` hợp đồng của BE (plan §1.2): `deliverySchedule[1].windowStart` → "Đợt giao 2
 * · Từ ngày", `paymentPlan[0].amount` → "Đợt thanh toán 1 · Số tiền", `deliverySchedule` → "Lịch giao". Trường lạ giữ
 * nguyên tên BE.
 */
export function contractFieldLabel(field: string): string {
  if (field === "deliverySchedule") return "Lịch giao";
  if (field === "paymentPlan") return "Lịch thanh toán";
  const batchLine = /^deliverySchedule\[(\d+)\]\.lines\[(\d+)\]\.(\w+)$/.exec(field);
  if (batchLine)
    return `Đợt giao ${Number(batchLine[1]) + 1} · dòng ${Number(batchLine[2]) + 1} · ${FIELD_NAMES[batchLine[3]!] ?? batchLine[3]}`;
  const entry = /^(deliverySchedule|paymentPlan)\[(\d+)\](?:\.(\w+))?$/.exec(field);
  if (entry) {
    const head = `${entry[1] === "deliverySchedule" ? "Đợt giao" : "Đợt thanh toán"} ${Number(entry[2]) + 1}`;
    return entry[3] ? `${head} · ${FIELD_NAMES[entry[3]] ?? entry[3]}` : head;
  }
  return field;
}

export {
  signOutcomeText,
  passedBatches,
  passedBatchesText,
  sendBlockers,
  sendBlockersText,
  SIGNED_FILE_ACCEPT,
  SIGNED_FILE_TYPE_MESSAGE,
  isSignedFileTypeAllowed,
} from "./sales-contract-send-rules";
