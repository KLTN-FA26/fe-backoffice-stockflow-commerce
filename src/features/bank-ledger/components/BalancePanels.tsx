"use client";

import { BANK_LEDGER_LABELS } from "@/constants/labels-bank-ledger";

import { formatDate, formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { FullMoney } from "@/features/reporting";
import { Fact, FactGrid } from "@/components/shared/DetailPanel";
import { Button } from "@/components/ui/button";

import { compareWithSepay, openingComparison } from "../selectors";

import type { SepayComparison } from "../selectors";
import type { BankLedger } from "../types";

const L = BANK_LEDGER_LABELS.panel;

/** Câu so số dư của sổ với số dư SePay báo. `noneText`: không có số SePay để so. */
export function SepayComparisonText({
  comparison,
  noneText,
}: {
  comparison: SepayComparison;
  noneText: string;
}) {
  if (comparison.kind === "none") return <>{noneText}</>;
  if (comparison.kind === "match")
    return (
      <span className="text-positive-ink">{L.sepayMatches(formatMoneyText(comparison.sepay))}</span>
    );
  return (
    <span className="text-danger">
      {L.sepayDiffers(formatMoneyText(comparison.sepay), formatMoneyText(comparison.gap))}
    </span>
  );
}

const formatMoneyText = (amount: number): string => formatMoney(amount, "VND");

/** Số dư đầu kỳ đến từ đâu: Kế toán nhập (khi, ai, ghi chú) hoặc suy ra từ số dư nhập ở ngày trước; và so với SePay. */
export function OpeningPanelBody({
  opening,
  canEnter,
  onEnter,
}: {
  opening: BankLedger["opening"];
  canEnter: boolean;
  onEnter: () => void;
}) {
  if (opening === null)
    return (
      <div className="space-y-3">
        <p className="text-ink-secondary text-sm">{L.openingNotEntered}</p>
        {canEnter && (
          <Button type="button" size="sm" onClick={onEnter}>
            {BANK_LEDGER_LABELS.actions.enterOpening}
          </Button>
        )}
      </div>
    );
  const day = formatDate(opening.enteredOn);
  return (
    <div className="space-y-4">
      <FactGrid columns={2}>
        <Fact label={BANK_LEDGER_LABELS.tiles.opening} strong>
          <FullMoney amount={opening.balance} />
        </Fact>
        <Fact label={L.source}>
          {opening.source === "DERIVED" ? L.sourceDerived(day) : L.sourceEntered(day)}
        </Fact>
        {opening.enteredByName && <Fact label={L.enteredBy}>{opening.enteredByName}</Fact>}
        {opening.enteredAt && <Fact label={L.enteredAt}>{formatDateTime(opening.enteredAt)}</Fact>}
        {opening.note && (
          <Fact label={L.note} wide>
            {opening.note}
          </Fact>
        )}
        <Fact label={L.sepayCompare} wide>
          <SepayComparisonText comparison={openingComparison(opening)} noneText={L.sepayNone} />
        </Fact>
      </FactGrid>
      {canEnter && (
        <Button type="button" size="sm" variant="outline" onClick={onEnter}>
          {L.editOpening}
        </Button>
      )}
    </div>
  );
}

/** Số dư cuối kỳ = đầu kỳ + vào − ra, với số thật, và so với số dư SePay báo sau giao dịch cuối kỳ. */
export function ClosingPanelBody({ ledger }: { ledger: BankLedger }) {
  if (ledger.closing === null || ledger.opening === null)
    return (
      <p className="text-ink-secondary text-sm">{BANK_LEDGER_LABELS.checks.noOpeningReason}</p>
    );
  const { closing, sepay } = ledger.checks.sepayBalance;
  return (
    <FactGrid columns={2}>
      <Fact label={L.openingPlus}>
        <FullMoney amount={ledger.opening.balance} />
      </Fact>
      <Fact label={L.plusIn}>
        <FullMoney amount={ledger.in.amount} className="text-positive-ink" />
      </Fact>
      <Fact label={L.minusOut}>
        <FullMoney amount={ledger.out.amount} className="text-danger" />
      </Fact>
      <Fact label={L.equalsClosing} strong>
        <FullMoney amount={ledger.closing} />
      </Fact>
      <Fact label={L.sepayCompare} wide>
        <SepayComparisonText
          comparison={compareWithSepay(closing, sepay)}
          noneText={L.closingSepayNone}
        />
      </Fact>
    </FactGrid>
  );
}
