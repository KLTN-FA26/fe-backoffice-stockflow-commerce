/**
 * Sổ dòng tiền — hàm thuần: trạng thái của dòng, lọc dòng theo chiều / khớp, phép tính của bốn ô đối chiếu (có `ok = null` khi không
 * đủ dữ kiện), so sánh số dư với SePay, đích của từng ô số. Không side effect.
 */

import { BANK_LEDGER_MATCHES, BANK_LEDGER_UNKNOWN } from "@/constants/bank-ledger";
import { BANK_LEDGER_LABELS } from "@/constants/labels-bank-ledger";

import type { BankLedgerDirection, BankLedgerMatch } from "@/constants/bank-ledger";
import type { BankLedger, BankLedgerChecks, BankLedgerOpening, BankLedgerRow } from "./types";

type MatchValue = BankLedgerRow["match"];
export type PillTone = "positive" | "warning" | "neutral";

/** Đã lập phiếu thu / khớp hoàn tiền xanh, còn chờ cam (việc cần xử lý), bỏ qua / không rõ trung tính. */
const MATCH_TONE: Record<BankLedgerMatch, PillTone> = {
  MATCHED: "positive",
  REFUND_MATCHED: "positive",
  UNMATCHED: "warning",
  IGNORED: "neutral",
};

export function matchPill(
  match: MatchValue,
  direction: BankLedgerDirection,
): { label: string; tone: PillTone } {
  const L = BANK_LEDGER_LABELS.table;
  if (match === BANK_LEDGER_UNKNOWN) return { label: L.unknownMatch, tone: "neutral" };
  const label = match === "UNMATCHED" && direction === "OUT" ? L.outUnmatched : L.matches[match];
  return { label, tone: MATCH_TONE[match] };
}

/** Giá trị chuỗi (từ ô lọc) → trạng thái khớp đã biết; không phải thì `null` (không ép kiểu). */
export function matchOf(value: string | null): BankLedgerMatch | null {
  return BANK_LEDGER_MATCHES.find((match) => match === value) ?? null;
}

export interface LedgerRowFilter {
  direction: BankLedgerDirection | null;
  match: BankLedgerMatch | null;
}

export const hasRowFilter = (filter: LedgerRowFilter): boolean =>
  filter.direction !== null || filter.match !== null;

/** Lọc phía FE trên các dòng đã tải (BE trả cả kỳ một lần, tối đa 5.000 dòng) — không gọi lại API. */
export function filterRows(
  rows: readonly BankLedgerRow[],
  filter: LedgerRowFilter,
): BankLedgerRow[] {
  return rows.filter(
    (row) =>
      (filter.direction === null || row.direction === filter.direction) &&
      (filter.match === null || row.match === filter.match),
  );
}

/** Ô "Tiền vào" / "Tiền ra" bấm → bảng lọc đúng chiều đó (và bỏ lọc khớp đang bật để số dòng bằng số ô). */
export function tileFilter(direction: BankLedgerDirection): LedgerRowFilter {
  return { direction, match: null };
}

/** Một phần của "Vào = khớp + chưa khớp + bỏ qua" bấm → dòng tiền VÀO đúng trạng thái khớp đó. */
export function inPartFilter(match: BankLedgerMatch): LedgerRowFilter {
  return { direction: "IN", match };
}

export type CheckOutcome = "ok" | "differs" | "unknown";

/** `ok = null` (không đủ dữ kiện) là "chưa đối chiếu được" — KHÔNG phải ✓ cũng không phải ✗. */
export function checkOutcome(ok: boolean | null): CheckOutcome {
  if (ok === null) return "unknown";
  return ok ? "ok" : "differs";
}

/** Chênh lệch tuyệt đối giữa hai vế. */
export const difference = (left: number, right: number): number => Math.abs(left - right);

export interface BalanceMovesCalc {
  outcome: CheckOutcome;
  /** `closing − opening`, `null` khi chưa có số dư đầu kỳ. */
  balanceChange: number | null;
  /** `in − out`. */
  flow: number;
  /** Lệch giữa hai vế (có số thật); `null` khi không tính được. */
  gap: number | null;
}

export function balanceMovesCalc(checks: BankLedgerChecks): BalanceMovesCalc {
  const { ok, opening, closing, in: moneyIn, out } = checks.balanceMoves;
  const flow = moneyIn - out;
  const balanceChange = opening === null || closing === null ? null : closing - opening;
  return {
    outcome: checkOutcome(ok),
    balanceChange,
    flow,
    gap: balanceChange === null ? null : difference(balanceChange, flow),
  };
}

export interface SepayCalc {
  outcome: CheckOutcome;
  closing: number | null;
  sepay: number | null;
  gap: number | null;
}

export function sepayCalc(checks: BankLedgerChecks): SepayCalc {
  const { ok, closing, sepay } = checks.sepayBalance;
  return {
    outcome: checkOutcome(ok),
    closing,
    sepay,
    gap: closing === null || sepay === null ? null : difference(closing, sepay),
  };
}

export interface InByMatchCalc {
  outcome: CheckOutcome;
  moneyIn: number;
  matched: number;
  unmatched: number;
  ignored: number;
  sumOfParts: number;
  gap: number;
}

export function inByMatchCalc(checks: BankLedgerChecks): InByMatchCalc {
  const { ok, in: moneyIn, matched, unmatched, ignored } = checks.inByMatch;
  const sumOfParts = matched + unmatched + ignored;
  return {
    outcome: checkOutcome(ok),
    moneyIn,
    matched,
    unmatched,
    ignored,
    sumOfParts,
    gap: difference(moneyIn, sumOfParts),
  };
}

/** Các dòng mà số dư của sổ khác số dư SePay báo (cả hai có số) — dòng lệch đầu tiên là nơi sổ và SePay bắt đầu khác nhau. */
export function differingBalanceRows(rows: readonly BankLedgerRow[]): BankLedgerRow[] {
  return rows.filter(
    (row) => row.balance !== null && row.sepayBalance !== null && row.balance !== row.sepayBalance,
  );
}

export type SepayComparison =
  | { kind: "none" }
  | { kind: "match"; sepay: number }
  | { kind: "differs"; sepay: number; gap: number };

/** Số dư của sổ so với số dư SePay báo (đầu kỳ: sau giao dịch cuối trước kỳ; cuối kỳ: sau giao dịch cuối kỳ). */
export function compareWithSepay(balance: number | null, sepay: number | null): SepayComparison {
  if (balance === null || sepay === null) return { kind: "none" };
  return balance === sepay
    ? { kind: "match", sepay }
    : { kind: "differs", sepay, gap: difference(balance, sepay) };
}

export const openingComparison = (opening: BankLedgerOpening): SepayComparison =>
  compareWithSepay(opening.balance, opening.sepayBalance);

/** Sổ chưa có số dư đầu kỳ: ô "Chưa nhập" và mời nhập. */
export const needsOpening = (ledger: BankLedger): boolean => ledger.opening === null;

/** Ngày lưu số dư đã nhập → số dư đó (nếu có) để nhập lại đúng ngày thì gửi kèm `version`. */
export function openingOfDay<T extends { balanceOn: string }>(
  openings: readonly T[] | undefined,
  day: string,
): T | undefined {
  return openings?.find((opening) => opening.balanceOn === day);
}
