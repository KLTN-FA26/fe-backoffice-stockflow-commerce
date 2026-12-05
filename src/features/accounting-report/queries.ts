/**
 * Báo cáo kế toán — truy vấn. Mỗi báo cáo một lần gọi BE: bảng đọc `rows` (trang) qua `select` trên CÙNG khoá với phần
 * tổng / số dư, nên React Query gọi một lần và bảng dùng được `ServerTableBody` như mọi danh sách.
 */

import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { getAccountingHome, getAgeing, getCustomerLedger, getReceiptsBook } from "./api";

import type { DateRange } from "@/lib/date-range";
import type { AgeingFilter, CustomerLedgerFilter, Paging, ReceiptsBookFilter } from "./selectors";

export const accountingReportKeys = {
  all: ["accounting-reports"] as const,
  home: (range: DateRange) => [...accountingReportKeys.all, "home", range] as const,
  receiptsBook: (params: ReceiptsBookFilter & Paging) =>
    [...accountingReportKeys.all, "receipts-book", params] as const,
  customerLedger: (params: CustomerLedgerFilter & Paging) =>
    [...accountingReportKeys.all, "customer-ledger", params] as const,
  ageing: (params: AgeingFilter & Paging) =>
    [...accountingReportKeys.all, "ageing", params] as const,
};

export function useAccountingHome(range: DateRange, enabled: boolean) {
  return useQuery({
    queryKey: accountingReportKeys.home(range),
    queryFn: ({ signal }) => getAccountingHome(range, signal),
    enabled,
    ...QUERY_TIMES.dashboard,
  });
}

function receiptsBookOptions(params: ReceiptsBookFilter & Paging, enabled: boolean) {
  return {
    queryKey: accountingReportKeys.receiptsBook(params),
    queryFn: ({ signal }: { signal: AbortSignal }) => getReceiptsBook(params, signal),
    enabled,
    ...QUERY_TIMES.list,
  };
}
export const useReceiptsBook = (params: ReceiptsBookFilter & Paging, enabled: boolean) =>
  useQuery(receiptsBookOptions(params, enabled));
export const useReceiptsBookRows = (params: ReceiptsBookFilter & Paging, enabled: boolean) =>
  useQuery({ ...receiptsBookOptions(params, enabled), select: (book) => book.rows });

function ledgerOptions(params: CustomerLedgerFilter & Paging, enabled: boolean) {
  return {
    queryKey: accountingReportKeys.customerLedger(params),
    queryFn: ({ signal }: { signal: AbortSignal }) => getCustomerLedger(params, signal),
    enabled,
    ...QUERY_TIMES.list,
  };
}
export const useCustomerLedger = (params: CustomerLedgerFilter & Paging, enabled: boolean) =>
  useQuery(ledgerOptions(params, enabled));
export const useCustomerLedgerRows = (params: CustomerLedgerFilter & Paging, enabled: boolean) =>
  useQuery({ ...ledgerOptions(params, enabled), select: (ledger) => ledger.rows });

function ageingOptions(params: AgeingFilter & Paging, enabled: boolean) {
  return {
    queryKey: accountingReportKeys.ageing(params),
    queryFn: ({ signal }: { signal: AbortSignal }) => getAgeing(params, signal),
    enabled,
    ...QUERY_TIMES.list,
  };
}
export const useAgeing = (params: AgeingFilter & Paging, enabled: boolean) =>
  useQuery(ageingOptions(params, enabled));
export const useAgeingRows = (params: AgeingFilter & Paging, enabled: boolean) =>
  useQuery({ ...ageingOptions(params, enabled), select: (report) => report.rows });
