/** Selector thuần cho thanh toán theo hợp đồng (docs 15). */

import { BANK_FEED_USER_ID } from "@/constants/bank-transaction";
import {
  FEE_INSTALLMENT_MILESTONES,
  INSTALLMENT_STATUS_BY_API,
  RECEIPT_STATUS_BY_API,
} from "@/constants/payment";
import {
  CANCELLATION_FEE_ITEM_NAME,
  FEE_ITEM_MILESTONE_LABELS,
  FEE_ITEM_NAME_LABELS,
  INSTALLMENT_MILESTONE_LABELS,
  PAYMENT_LABELS,
  PAYMENT_LIST_LABELS,
} from "@/constants/labels-payment";
import { INSTALLMENT_SPLIT_LABELS } from "@/constants/labels-payment-credit";
import { daysBetween, todayIso } from "@/lib/date-range";
import { formatDate } from "@/lib/format/date";
import { shortInstallmentName } from "@/lib/format/installment-name";
import { statusLabelVi } from "@/lib/status-map";

import { displaySeq, isRemainder } from "./installment-split";
import { installmentTakesMoney } from "./lifecycle";

import type {
  InstallmentDisplayStatus,
  InstallmentReadStatus,
  ReceiptReadStatus,
} from "@/constants/payment";
import type { Installment, ReceiptFormValues, Receivable } from "./types";

const L = PAYMENT_LABELS.installments;

/** Nhãn tiếng Việt; trạng thái chưa có nhãn → "Không rõ", không lộ mã tiếng Anh ("Partially Paid") — BO-UX-6. */
export function installmentStatusLabel(status: InstallmentReadStatus): string {
  return (
    statusLabelVi(INSTALLMENT_STATUS_BY_API[status], "payment") ?? PAYMENT_LIST_LABELS.unknownStatus
  );
}

/**
 * Trạng thái hiển thị của đợt: đợt còn nợ đã qua hạn trả hiện "Overdue" (cờ `overdue` của BE —
 * quá hạn không còn là trạng thái, WF-05 fix plan §8; docs 15 §4.1 bước 4).
 */
export function displayStatus(
  installment: Pick<Installment, "status" | "overdue">,
): InstallmentDisplayStatus {
  return installment.overdue ? "OVERDUE" : installment.status;
}

export function receiptStatusLabel(status: ReceiptReadStatus): string {
  return (
    statusLabelVi(RECEIPT_STATUS_BY_API[status], "payment") ?? PAYMENT_LIST_LABELS.unknownStatus
  );
}

/**
 * Số ngày quá hạn của đợt: R5-12 `daysOverdue` khi BE gửi, không thì tính từ hạn trả tới hôm nay (giờ Việt Nam). Đợt
 * không có cờ `overdue` → 0.
 */
export function daysOverdue(
  installment: Pick<Installment, "overdue" | "dueDate"> & { daysOverdue?: number | null },
  today: string = todayIso(),
): number {
  if (!installment.overdue) return 0;
  if (installment.daysOverdue != null) return installment.daysOverdue;
  const due = installment.dueDate;
  return due ? Math.max(0, daysBetween(due.slice(0, 10), today)) : 0;
}

export function milestoneLabel(milestone: Installment["milestone"]): string {
  return INSTALLMENT_MILESTONE_LABELS[milestone];
}

/** Tên đợt / khoản phí như người dùng đọc: khoản phí BE (tiếng Anh) dịch sang tiếng Việt, tên đợt bỏ chữ "Thanh toán" đầu. */
export function installmentName(name: string): string {
  return FEE_ITEM_NAME_LABELS[name.trim()] ?? shortInstallmentName(name);
}

/**
 * Mốc của một đợt cụ thể: khoản phí (`CANCELLATION_FEE`) lập khi huỷ đơn hay khi đóng phần còn lại — kể cả phần phí của
 * các đợt giao đã đóng chuyển sang (audit r3 LM-3) — đọc theo tên BE đặt; tên lạ → nhãn chung của mốc.
 */
export function installmentMilestoneLabel(installment: {
  milestone: Installment["milestone"];
  name?: string | null;
}): string {
  const name = installment.name?.trim();
  if (installment.milestone === "CANCELLATION_FEE" && name && FEE_ITEM_NAME_LABELS[name]) {
    return name === CANCELLATION_FEE_ITEM_NAME
      ? FEE_ITEM_MILESTONE_LABELS.cancellation
      : FEE_ITEM_MILESTONE_LABELS.remainderClosure;
  }
  return milestoneLabel(installment.milestone);
}

/**
 * "Đợt giao 2" khi đợt gắn đợt giao (docs 15 §4.1, BR-08); không gắn → "Không gắn đợt giao". BE wave 2 (HOP-DONG-API-2
 * §C6 BS3, E-BO8) kèm đợt giao đã giao chưa: "Đợt giao 2: đã giao ngày 05/12/2026" / "Đợt giao 2: chưa giao" — chỉ nói
 * "chưa giao" khi BE gửi `deliveryBatchId` (BE cũ không gửi gì thì không đoán). Đợt giao đã đóng mà chưa từng giao
 * (`deliveryBatchClosed`) sẽ không bao giờ giao: "Đợt giao 2: đã đóng, không giao", không phải "chưa giao".
 */
export function deliveryBatchLabel(
  installment: Pick<Installment, "deliveryBatchSeq"> &
    Partial<
      Pick<Installment, "deliveryBatchId" | "deliveryBatchDeliveredAt" | "deliveryBatchClosed">
    >,
): string {
  const seq = installment.deliveryBatchSeq;
  if (seq == null) return L.notTied;
  if (installment.deliveryBatchDeliveredAt)
    return L.batchDelivered(seq, formatDate(installment.deliveryBatchDeliveredAt));
  if (installment.deliveryBatchClosed) return L.batchClosedUndelivered(seq);
  return installment.deliveryBatchId ? L.batchNotDelivered(seq) : L.batchTied(seq);
}

/**
 * Đợt đang chặn bàn giao: `BEFORE_DELIVERY` chưa `Paid` / `Cancelled` (docs 15 BR-08). Đợt gắn đợt
 * giao k chỉ chặn bàn giao của đợt k; đợt không gắn chặn từ lần bàn giao đầu — nhãn kèm `deliveryBatchLabel`.
 */
export function blocksHandover(
  installment: Pick<Installment, "milestone" | "status" | "handoverGrantId">,
): boolean {
  return (
    installment.milestone === "BEFORE_DELIVERY" &&
    installmentTakesMoney(installment.status) &&
    !installment.handoverGrantId
  );
}

/** K5: đợt trước giao còn nợ mà đợt giao đã được cho giao trước (`handoverGrantId`) — "Giao trước · chưa thu". */
export function handoverGrantedUnpaid(
  installment: Pick<Installment, "milestone" | "status" | "handoverGrantId">,
): boolean {
  return (
    installment.milestone === "BEFORE_DELIVERY" &&
    installmentTakesMoney(installment.status) &&
    !!installment.handoverGrantId
  );
}

/** Đợt có thể thêm vào phiếu thu (còn nhận tiền và còn số phải thu > 0). */
export function payableInstallments(installments: readonly Installment[]): Installment[] {
  return installments.filter((i) => installmentTakesMoney(i.status) && i.outstanding > 0);
}

/** Tổng các dòng của form phiếu thu — dòng chưa nhập số hợp lệ tính 0. */
export function receiptFormTotal(lines: ReceiptFormValues["lines"]): number {
  return lines.reduce((sum, line) => {
    const amount = /^\d+$/.test(line.amount.trim()) ? Number(line.amount.trim()) : 0;
    return sum + amount;
  }, 0);
}

/** Khoản phí (huỷ đơn / đóng phần còn lại / chuyến hỏng cũ), không phải đợt của lịch — FE-7. */
export function isFeeInstallment(installment: { milestone?: Installment["milestone"] | null }) {
  return FEE_INSTALLMENT_MILESTONES.some((fee) => fee === installment.milestone);
}

type TitleSource = {
  seq: number;
  name?: string | null;
  milestone?: Installment["milestone"] | null;
  /** P8 (BR-38): đợt con "phần còn lại" mang số đợt gốc. */
  splitRole?: Installment["splitRole"];
  parentSeq?: number | null;
};

/**
 * Tên đợt hiển thị: "Đợt 2 · Trước khi giao". Khoản phí (seq 21–40) không gọi "Đợt 21": chỉ tên khoản phí
 * ("Phí huỷ đơn"), không có tên thì nhãn mốc (FE-7).
 */
export function installmentTitle(installment: TitleSource): string {
  const name = installment.name ? installmentName(installment.name) : null;
  if (installment.milestone && isFeeInstallment(installment))
    return name ?? milestoneLabel(installment.milestone);
  const seq = displaySeq(installment);
  if (isRemainder(installment) && !name) return INSTALLMENT_SPLIT_LABELS.remainderTitle(seq);
  return name ? `Đợt ${seq} · ${name}` : `Đợt ${seq}`;
}

/** Đợt trong câu (nhãn nút cho trình đọc màn hình): "đợt 4", khoản phí → tên khoản phí. */
export function installmentRef(installment: TitleSource): string {
  if (installment.milestone && isFeeInstallment(installment)) return installmentTitle(installment);
  return isRemainder(installment)
    ? INSTALLMENT_SPLIT_LABELS.remainderRef(displaySeq(installment))
    : `đợt ${installment.seq}`;
}

/**
 * Phiếu thu hệ thống tự lập từ chuyển khoản SePay (BE PR #490): người lập là tài khoản "Bank feed (SePay)"
 * (`BankFeedUser.ID`) → hiện nhãn "Tự động".
 */
export function isAutomaticReceipt(receipt: { recordedBy?: string | null }): boolean {
  return receipt.recordedBy === BANK_FEED_USER_ID;
}

/**
 * Phần hạn mức đã dùng của khách, % làm tròn: dư nợ tính hạn mức (BE `exposure` = còn phải thu + phần sau giao của hàng
 * chưa giao, 15 BR-10) / hạn mức. Null khi khách chưa có hạn mức (hoặc hạn mức 0) hay BE không gửi dư nợ.
 */
export function creditUsedPercent(row: {
  creditLimit?: number | null;
  exposure?: number | null;
}): number | null {
  if (row.creditLimit == null || row.creditLimit <= 0 || row.exposure == null) return null;
  return Math.round((row.exposure / row.creditLimit) * 100);
}

/** The five aging buckets of a BE receivables row / totals line — a bucket the BE leaves out reads 0, none is merged. */
export function receivableAging(source: {
  notYetDue?: number | null | undefined;
  overdue1To30?: number | null | undefined;
  overdue31To60?: number | null | undefined;
  overdue61To90?: number | null | undefined;
  overdueOver90?: number | null | undefined;
}) {
  return {
    notYetDue: source.notYetDue ?? 0,
    d1to30: source.overdue1To30 ?? 0,
    d31to60: source.overdue31To60 ?? 0,
    d61to90: source.overdue61To90 ?? 0,
    over90: source.overdueOver90 ?? 0,
  };
}

/* ── Công nợ phải thu theo khách ─────────────────────────────────────── */

/**
 * What a customer owes, split so that the parts add up: total = overdue + not due yet, payments due on signing included.
 * The report keeps those apart (docs 15 §4.3); a server that sends no `totalOwed` still gives the late ones.
 */
export function debtSplit(
  row: Pick<Receivable, "owed" | "totalOwed" | "overdue" | "signingOverdue">,
) {
  const total = row.totalOwed ?? row.owed + row.signingOverdue;
  const overdue = row.overdue + row.signingOverdue;
  return { total, overdue, notYetDue: Math.max(0, total - overdue) };
}

/** The earliest due day among each customer's late installments, by customer id. */
export function oldestDueByCustomer(
  late: readonly Pick<Installment, "customerId" | "dueDate">[],
): ReadonlyMap<string, string> {
  const oldest = new Map<string, string>();
  for (const { customerId, dueDate } of late) {
    if (!dueDate) continue;
    const day = dueDate.slice(0, 10);
    const known = oldest.get(customerId);
    if (!known || day < known) oldest.set(customerId, day);
  }
  return oldest;
}

/**
 * How many days the customer's oldest late payment is late; `null` when nothing is late or its day is not known. The
 * report's own oldest day leaves payments on signing out, so the installments (`oldestInstallment`) are read beside it.
 */
export function lateDays(
  row: Pick<Receivable, "overdue" | "signingOverdue" | "oldestDueOn">,
  oldestInstallment: string | undefined,
  today: string = todayIso(),
): number | null {
  if (row.overdue + row.signingOverdue <= 0) return null;
  const days = [oldestInstallment, row.overdue > 0 ? row.oldestDueOn : null]
    .filter((day): day is string => !!day)
    .map((day) => daysBetween(day.slice(0, 10), today));
  const oldest = Math.max(0, ...days);
  return oldest > 0 ? oldest : null;
}
