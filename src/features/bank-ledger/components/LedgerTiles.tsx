"use client";

import { BANK_LEDGER_LABELS } from "@/constants/labels-bank-ledger";

import { MoneyStat } from "@/components/shared/MoneyStat";

import { tileFilter } from "../selectors";

import type { LedgerFilterState } from "./useLedgerFilters";
import type { BankLedger } from "../types";

const L = BANK_LEDGER_LABELS.tiles;

export type LedgerPanelKind = "opening" | "closing";

/**
 * Bốn ô tiền: số dư đầu kỳ · tiền vào · tiền ra · số dư cuối kỳ — số rút gọn lớn + số đầy đủ bên dưới, không dòng mô tả.
 * Bấm: đầu / cuối kỳ → ngăn nguồn số dư và so sánh SePay (chưa nhập số dư đầu kỳ → mời nhập); vào / ra → bảng lọc đúng chiều.
 */
export function LedgerTiles({
  ledger,
  canEnterOpening,
  filters,
  onOpenPanel,
  onEnterOpening,
  onShowRows,
}: {
  ledger: BankLedger;
  canEnterOpening: boolean;
  filters: LedgerFilterState;
  onOpenPanel: (panel: LedgerPanelKind) => void;
  onEnterOpening: () => void;
  onShowRows: () => void;
}) {
  const showDirection = (direction: "IN" | "OUT") => () => {
    filters.setFilter(tileFilter(direction));
    onShowRows();
  };
  return (
    <section
      aria-label={L.groupLabel}
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      <MoneyStat
        label={L.opening}
        amount={ledger.opening?.balance ?? null}
        emptyText={L.notEntered}
        // Chưa nhập số dư đầu kỳ + có quyền → mở thẳng hộp thoại nhập; còn lại mở ngăn nguồn số dư
        onSelect={
          ledger.opening === null && canEnterOpening ? onEnterOpening : () => onOpenPanel("opening")
        }
      />
      <MoneyStat
        label={L.in}
        amount={ledger.in.amount}
        tone="positive"
        onSelect={showDirection("IN")}
      />
      <MoneyStat label={L.out} amount={ledger.out.amount} onSelect={showDirection("OUT")} />
      <MoneyStat
        label={L.closing}
        amount={ledger.closing}
        emptyText={L.notComputed}
        onSelect={() => onOpenPanel("closing")}
      />
    </section>
  );
}
