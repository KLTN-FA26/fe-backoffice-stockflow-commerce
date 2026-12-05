"use client";

import { Check, Minus, X } from "lucide-react";
import { cn } from "cn";

import { BANK_LEDGER_LABELS } from "@/constants/labels-bank-ledger";

import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { balanceMovesCalc, inByMatchCalc, sepayCalc } from "../selectors";

import type { LucideIcon } from "lucide-react";
import type { CheckOutcome } from "../selectors";
import type { BankLedger } from "../types";

const L = BANK_LEDGER_LABELS.checks;

export type CheckKind = "balanceMoves" | "sepayBalance" | "inByMatch" | "manualReceipts";

const OUTCOME_STYLE: Record<CheckOutcome, { icon: LucideIcon; tone: string }> = {
  ok: { icon: Check, tone: "text-positive-ink" },
  differs: { icon: X, tone: "text-danger" },
  unknown: { icon: Minus, tone: "text-ink-secondary" },
};

function outcomeText(outcome: CheckOutcome, gap: number | null): string {
  if (outcome === "ok") return L.ok;
  if (outcome === "differs") return L.differs(gap === null ? "" : formatMoney(gap, "VND"));
  return L.cannotJudge;
}

function CheckCell({
  title,
  onOpen,
  outcome,
  text,
}: {
  title: string;
  onOpen: () => void;
  outcome: CheckOutcome | null;
  text: string;
}) {
  const style = outcome ? OUTCOME_STYLE[outcome] : null;
  const Icon = style?.icon;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="border-border-default bg-bg-surface hover:bg-bg-subtle focus-visible:bg-bg-subtle min-w-0 rounded-[var(--card-radius)] border p-3 text-left shadow-[var(--card-shadow)] transition-colors outline-none"
    >
      <span className="text-ink-secondary block truncate text-xs font-medium">{title}</span>
      <span
        className={cn(
          "mt-1.5 flex items-center gap-1.5 text-sm font-semibold tabular-nums",
          style?.tone ?? "text-ink-primary",
        )}
      >
        {Icon && <Icon className="size-4 shrink-0" aria-hidden />}
        <span className="truncate">{text}</span>
      </span>
    </button>
  );
}

/**
 * Bốn ô đối chiếu. `ok = null` (chưa nhập số dư đầu kỳ / SePay không gửi số dư) là "chưa đối chiếu được" — không phải ✓
 * cũng không phải ✗. Bấm ô → phép tính với số thật, các dòng lệch, hoặc danh sách phiếu thu tay.
 */
export function LedgerChecks({
  ledger,
  onOpen,
}: {
  ledger: BankLedger;
  onOpen: (kind: CheckKind) => void;
}) {
  const moves = balanceMovesCalc(ledger.checks);
  const sepay = sepayCalc(ledger.checks);
  const inMatch = inByMatchCalc(ledger.checks);
  const manual = ledger.checks.manualReceipts;
  return (
    <section
      aria-label={L.groupLabel}
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      <CheckCell
        title={L.balanceMoves}
        outcome={moves.outcome}
        text={outcomeText(moves.outcome, moves.gap)}
        onOpen={() => onOpen("balanceMoves")}
      />
      <CheckCell
        title={L.sepayBalance}
        outcome={sepay.outcome}
        text={outcomeText(sepay.outcome, sepay.gap)}
        onOpen={() => onOpen("sepayBalance")}
      />
      <CheckCell
        title={L.inByMatch}
        outcome={inMatch.outcome}
        text={outcomeText(inMatch.outcome, inMatch.gap)}
        onOpen={() => onOpen("inByMatch")}
      />
      <CheckCell
        title={L.manualReceipts}
        outcome={null}
        text={`${L.manualCount(formatNumber(manual.count))} · ${formatMoney(manual.amount, "VND")}`}
        onOpen={() => onOpen("manualReceipts")}
      />
    </section>
  );
}
