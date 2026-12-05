"use client";

import { BANK_LEDGER_LABELS } from "@/constants/labels-bank-ledger";

import { SlideOverPanel } from "@/components/shared/SlideOverPanel";

import { ClosingPanelBody, OpeningPanelBody } from "./BalancePanels";
import { BalanceMovesPanel, InByMatchPanel } from "./CheckPanels";
import { ManualReceiptsPanel } from "./ManualReceiptsPanel";
import { SepayBalancePanel } from "./SepayBalancePanel";

import type { DateRange } from "@/lib/date-range";
import type { LedgerRowFilter } from "../selectors";
import type { BankLedger } from "../types";
import type { CheckKind } from "./LedgerChecks";
import type { LedgerPanelKind } from "./LedgerTiles";

export type LedgerPanel = LedgerPanelKind | CheckKind;

const TITLES: Record<LedgerPanel, string> = {
  opening: BANK_LEDGER_LABELS.panel.openingTitle,
  closing: BANK_LEDGER_LABELS.panel.closingTitle,
  balanceMoves: BANK_LEDGER_LABELS.calc.balanceMovesTitle,
  sepayBalance: BANK_LEDGER_LABELS.calc.sepayTitle,
  inByMatch: BANK_LEDGER_LABELS.calc.inByMatchTitle,
  manualReceipts: BANK_LEDGER_LABELS.calc.manualTitle,
};

/** Ngăn chi tiết trượt từ phải: nguồn số dư đầu / cuối kỳ, phép tính của từng ô đối chiếu, danh sách phiếu thu tay. */
export function LedgerPanels({
  panel,
  ledger,
  range,
  canEnterOpening,
  onClose,
  onEnterOpening,
  onShowRows,
}: {
  panel: LedgerPanel | null;
  ledger: BankLedger;
  range: DateRange;
  canEnterOpening: boolean;
  onClose: () => void;
  onEnterOpening: () => void;
  onShowRows: (filter: LedgerRowFilter) => void;
}) {
  return (
    <SlideOverPanel
      open={panel !== null}
      onClose={onClose}
      title={panel ? TITLES[panel] : ""}
      size={panel === "sepayBalance" || panel === "manualReceipts" ? "xl" : "md"}
    >
      {panel === "opening" && (
        <OpeningPanelBody
          opening={ledger.opening}
          canEnter={canEnterOpening}
          onEnter={onEnterOpening}
        />
      )}
      {panel === "closing" && <ClosingPanelBody ledger={ledger} />}
      {panel === "balanceMoves" && <BalanceMovesPanel ledger={ledger} />}
      {panel === "sepayBalance" && <SepayBalancePanel ledger={ledger} />}
      {panel === "inByMatch" && <InByMatchPanel ledger={ledger} onShowRows={onShowRows} />}
      {panel === "manualReceipts" && (
        <ManualReceiptsPanel ledger={ledger} range={range} enabled={panel === "manualReceipts"} />
      )}
    </SlideOverPanel>
  );
}
