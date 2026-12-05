"use client";

import { BANK_LEDGER_LABELS } from "@/constants/labels-bank-ledger";

import { FullMoney } from "@/features/reporting";

import { balanceMovesCalc, inByMatchCalc, inPartFilter } from "../selectors";

import { CalcLine, CalcList, MaybeMoney, OutcomeLine } from "./check-calc";

import type { LedgerRowFilter } from "../selectors";
import type { BankLedger } from "../types";

const L = BANK_LEDGER_LABELS.calc;
const CHECKS = BANK_LEDGER_LABELS.checks;

/** Phép 1: (số dư cuối − số dư đầu) so với (tiền vào − tiền ra), với số thật. */
export function BalanceMovesPanel({ ledger }: { ledger: BankLedger }) {
  const calc = balanceMovesCalc(ledger.checks);
  return (
    <div className="space-y-3">
      <CalcList>
        <CalcLine label={L.closingMinusOpening}>
          <MaybeMoney amount={calc.balanceChange} missing={L.missing} />
        </CalcLine>
        <CalcLine label={L.inMinusOut}>
          <FullMoney amount={calc.flow} />
        </CalcLine>
        <CalcLine label={L.difference} strong>
          <OutcomeLine outcome={calc.outcome} gap={calc.gap} reason={CHECKS.noOpeningReason} />
        </CalcLine>
      </CalcList>
    </div>
  );
}

/** Phép 3: tiền vào = đã khớp + chưa khớp + bỏ qua; từng phần bấm được → các dòng tiền vào đúng trạng thái đó. */
export function InByMatchPanel({
  ledger,
  onShowRows,
}: {
  ledger: BankLedger;
  onShowRows: (filter: LedgerRowFilter) => void;
}) {
  const calc = inByMatchCalc(ledger.checks);
  const parts = [
    { match: "MATCHED", label: L.matchedPart, amount: calc.matched },
    { match: "UNMATCHED", label: L.unmatchedPart, amount: calc.unmatched },
    { match: "IGNORED", label: L.ignoredPart, amount: calc.ignored },
  ] as const;
  return (
    <CalcList>
      <CalcLine label={L.inTotal}>
        <FullMoney amount={calc.moneyIn} />
      </CalcLine>
      {parts.map((part) => (
        <CalcLine key={part.match} label={part.label}>
          <button
            type="button"
            aria-label={L.viewRows(part.label)}
            onClick={() => onShowRows(inPartFilter(part.match))}
            className="text-accent-text rounded-(--r-sm) hover:underline"
          >
            <FullMoney amount={part.amount} />
          </button>
        </CalcLine>
      ))}
      <CalcLine label={L.sumOfParts}>
        <FullMoney amount={calc.sumOfParts} />
      </CalcLine>
      <CalcLine label={L.difference} strong>
        <OutcomeLine outcome={calc.outcome} gap={calc.gap} reason="" />
      </CalcLine>
    </CalcList>
  );
}
