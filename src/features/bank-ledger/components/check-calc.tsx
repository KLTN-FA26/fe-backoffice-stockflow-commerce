import { BANK_LEDGER_LABELS } from "@/constants/labels-bank-ledger";

import { formatMoney } from "@/lib/format/money";

import { FullMoney } from "@/features/reporting";

import type { ReactNode } from "react";
import type { CheckOutcome } from "../selectors";

const L = BANK_LEDGER_LABELS.checks;

/** Một dòng của phép tính: nhãn bên trái, số bên phải; `strong` cho kết quả cuối. */
export function CalcLine({
  label,
  strong = false,
  children,
}: {
  label: string;
  strong?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="border-border-default flex items-baseline justify-between gap-4 border-b py-2 last:border-b-0">
      <dt className="text-ink-secondary text-[0.8125rem]">{label}</dt>
      <dd
        className={strong ? "text-ink-primary text-sm font-semibold" : "text-ink-primary text-sm"}
      >
        {children}
      </dd>
    </div>
  );
}

export function CalcList({ children }: { children: ReactNode }) {
  return <dl className="border-border-default rounded-(--r-md) border px-3">{children}</dl>;
}

/** Số tiền của một vế, hoặc câu "chưa tính được" khi vế đó chưa có (null). */
export function MaybeMoney({ amount, missing }: { amount: number | null; missing: string }) {
  return amount === null ? (
    <span className="text-ink-secondary">{missing}</span>
  ) : (
    <FullMoney amount={amount} />
  );
}

/** Kết luận của một phép đối chiếu: khớp / lệch bao nhiêu / chưa đối chiếu được (kèm lý do). */
export function OutcomeLine({
  outcome,
  gap,
  reason,
}: {
  outcome: CheckOutcome;
  gap: number | null;
  reason: string;
}) {
  if (outcome === "ok") return <span className="text-positive-ink font-medium">{L.ok}</span>;
  if (outcome === "differs")
    return (
      <span className="text-danger font-medium">
        {L.differs(gap === null ? "" : formatMoney(gap, "VND"))}
      </span>
    );
  return (
    <span className="text-ink-secondary">
      {L.cannotJudge}. {reason}
    </span>
  );
}
