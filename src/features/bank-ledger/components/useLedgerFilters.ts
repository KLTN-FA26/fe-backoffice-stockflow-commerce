"use client";

import { parseAsStringLiteral, useQueryStates } from "nuqs";

import { BANK_LEDGER_DIRECTIONS, BANK_LEDGER_MATCHES } from "@/constants/bank-ledger";

import type { BankLedgerDirection, BankLedgerMatch } from "@/constants/bank-ledger";
import type { LedgerRowFilter } from "../selectors";

const PARSERS = {
  direction: parseAsStringLiteral(BANK_LEDGER_DIRECTIONS),
  match: parseAsStringLiteral(BANK_LEDGER_MATCHES),
};

export interface LedgerFilterState {
  filter: LedgerRowFilter;
  setFilter: (filter: LedgerRowFilter) => void;
  setDirection: (direction: BankLedgerDirection | null) => void;
  setMatch: (match: BankLedgerMatch | null) => void;
  reset: () => void;
}

/** Bộ lọc bảng từng giao dịch trên URL (nuqs `direction`, `match`): F5 và link gửi đồng nghiệp giữ nguyên. Không lên BE. */
export function useLedgerFilters(): LedgerFilterState {
  const [query, setQuery] = useQueryStates(PARSERS);
  return {
    filter: { direction: query.direction, match: query.match },
    setFilter: (next) => void setQuery({ direction: next.direction, match: next.match }),
    setDirection: (direction) => void setQuery({ direction }),
    setMatch: (match) => void setQuery({ match }),
    reset: () => void setQuery({ direction: null, match: null }),
  };
}
