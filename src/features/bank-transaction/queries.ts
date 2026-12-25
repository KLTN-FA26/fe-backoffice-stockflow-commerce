/** Giao dịch ngân hàng — query hooks. */

import { useQuery } from "@tanstack/react-query";

import { BANK_TRANSACTION_ROUTES } from "@/constants/bank-transaction";
import { formatMoney } from "@/lib/format/money";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { createDetailQuery, createListQuery, createQueryKeys } from "@/lib/api/query-factory";

import {
  getBankSummary,
  getBankTransaction,
  listBankTransactions,
  listCustomerInstallments,
  listMatchingInstallments,
  searchInstallments,
  type BankFilterParams,
  type ListBankTransactionParams,
} from "./api";

import type { QueueItem } from "@/components/backoffice/NextInQueue";
import type { BankTransactionDirection } from "@/constants/bank-transaction";
import type { BankTransaction } from "./types";

export const bankTransactionKeys = {
  ...createQueryKeys<ListBankTransactionParams>("bank-transactions"),
  /** Dưới root `bank-transactions`: gán / bỏ qua một giao dịch (invalidate `all`) làm mới tổng. */
  summary: (filters: BankFilterParams) => ["bank-transactions", "summary", filters] as const,
  installments: (customerId: string) => ["bank-transactions", "installments", customerId] as const,
  matchingInstallments: (amount: number, customerId: string | null) =>
    ["bank-transactions", "installments", "matching", amount, customerId ?? ""] as const,
  installmentSearch: (search: string) =>
    ["bank-transactions", "installments", "search", search] as const,
};

export const useBankTransactions = createListQuery<BankTransaction, ListBankTransactionParams>(
  bankTransactionKeys,
  listBankTransactions,
);

export const useBankTransaction = createDetailQuery<BankTransaction>(
  bankTransactionKeys,
  getBankTransaction,
);

/**
 * The next transaction waiting in the same direction once this one was dealt with: `undefined` while it is read or when it
 * cannot be, `null` when none is left. Incoming money is asked for exactly as the tab "Chờ xử lý" counts it, so both share
 * one answer.
 */
export function useNextBankTransaction(
  id: string,
  direction: BankTransactionDirection,
  enabled: boolean,
): QueueItem | null | undefined {
  const { data } = useBankTransactions(
    {
      page: 0,
      size: 1,
      status: "NEEDS_REVIEW",
      ...(direction === "OUT" ? { direction } : {}),
    },
    { enabled },
  );
  if (!enabled || !data) return undefined;
  const row = data.items[0];
  if (!row) return null;
  // The answer read before this decision, still being read again
  if (row.id === id) return undefined;
  return {
    code: formatMoney(row.amount, row.currency),
    href: BANK_TRANSACTION_ROUTES.detail(row.id),
    waiting: data.totalElements,
  };
}

/** Số giao dịch + tổng tiền về theo đúng bộ lọc của bảng (K2). */
export function useBankSummary(filters: BankFilterParams, enabled: boolean) {
  return useQuery({
    queryKey: bankTransactionKeys.summary(filters),
    queryFn: ({ signal }) => getBankSummary(filters, signal),
    enabled,
    ...QUERY_TIMES.list,
  });
}

/** Đợt của khách để gán — chỉ khi form đang mở và đã chọn khách. */
export function useCustomerInstallments(customerId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: bankTransactionKeys.installments(customerId ?? ""),
    queryFn: ({ signal }) => listCustomerInstallments(customerId ?? "", signal),
    enabled: enabled && !!customerId,
    ...QUERY_TIMES.list,
  });
}

/** Đợt còn phải thu đúng bằng số tiền giao dịch (của khách nhận ra, hoặc đợt đã đến hạn của mọi khách). */
export function useMatchingInstallments(amount: number, customerId: string | null) {
  return useQuery({
    queryKey: bankTransactionKeys.matchingInstallments(amount, customerId),
    queryFn: ({ signal }) => listMatchingInstallments({ amount, customerId }, signal),
    ...QUERY_TIMES.list,
  });
}

/** Tìm đợt theo số hợp đồng / số đơn khi chưa chọn khách — chỉ khi đã gõ đủ `minLength` ký tự. */
export function useInstallmentSearch(search: string, enabled: boolean) {
  const term = search.trim();
  return useQuery({
    queryKey: bankTransactionKeys.installmentSearch(term),
    queryFn: ({ signal }) => searchInstallments(term, signal),
    enabled: enabled && term.length > 0,
    ...QUERY_TIMES.list,
  });
}
