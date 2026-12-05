/** Sổ dòng tiền — query hooks. Không có quyền đọc / kỳ sai thì KHÔNG gọi BE (không bao giờ hiện 0 giả). */

import { useQuery } from "@tanstack/react-query";

import { BANK_LEDGER_QUERY_ROOT } from "@/constants/bank-ledger";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { fetchBankLedger, listManualReceipts, listOpeningBalances } from "./api";

import type { DateRange } from "@/lib/date-range";

export const bankLedgerKeys = {
  all: [BANK_LEDGER_QUERY_ROOT] as const,
  ledger: (range: DateRange | null) => [BANK_LEDGER_QUERY_ROOT, "ledger", range] as const,
  manualReceipts: (range: DateRange | null, page: number, size: number) =>
    [BANK_LEDGER_QUERY_ROOT, "manual-receipts", range, page, size] as const,
  openings: [BANK_LEDGER_QUERY_ROOT, "openings"] as const,
};

export function useBankLedger(range: DateRange | null, enabled: boolean) {
  return useQuery({
    queryKey: bankLedgerKeys.ledger(range),
    queryFn: ({ signal }) => fetchBankLedger(range as DateRange, signal),
    enabled: enabled && range !== null,
    ...QUERY_TIMES.dashboard,
  });
}

/** Danh sách phiếu thu tay — chỉ khi panel mở (`enabled`). */
export function useManualReceipts(
  range: DateRange | null,
  page: number,
  size: number,
  enabled: boolean,
) {
  return useQuery({
    queryKey: bankLedgerKeys.manualReceipts(range, page, size),
    queryFn: ({ signal }) => listManualReceipts({ ...(range as DateRange), page, size }, signal),
    enabled: enabled && range !== null,
    ...QUERY_TIMES.list,
  });
}

/** Các số dư đã nhập — chỉ khi hộp thoại nhập số dư mở: cho biết ngày nào đã có số dư và `version` của nó. */
export function useOpeningBalances(enabled: boolean) {
  return useQuery({
    queryKey: bankLedgerKeys.openings,
    queryFn: ({ signal }) => listOpeningBalances(signal),
    enabled,
    ...QUERY_TIMES.list,
  });
}
