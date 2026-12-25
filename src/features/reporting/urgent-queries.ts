import { useQuery } from "@tanstack/react-query";

import { FINANCE_QUERY_ROOT } from "@/constants/finance-report";

import { QUERY_TIMES } from "@/lib/api/query-client";

import {
  listCreditRequestsToDecide,
  listRejectedEInvoices,
  listSchedulesToApprove,
  listUnmatchedBankTransactions,
} from "./urgent-api";

type UrgentList = "unmatched" | "rejected-invoices" | "schedules" | "credit-requests";
const keyOf = (list: UrgentList, size: number) => [FINANCE_QUERY_ROOT, list, size] as const;

export function useUnmatchedBankTransactions(size: number, enabled: boolean) {
  return useQuery({
    queryKey: keyOf("unmatched", size),
    queryFn: ({ signal }) => listUnmatchedBankTransactions(size, signal),
    enabled,
    ...QUERY_TIMES.dashboard,
  });
}

export function useRejectedEInvoices(size: number, enabled: boolean) {
  return useQuery({
    queryKey: keyOf("rejected-invoices", size),
    queryFn: ({ signal }) => listRejectedEInvoices(size, signal),
    enabled,
    ...QUERY_TIMES.dashboard,
  });
}

export function useSchedulesToApprove(size: number, enabled: boolean) {
  return useQuery({
    queryKey: keyOf("schedules", size),
    queryFn: ({ signal }) => listSchedulesToApprove(size, signal),
    enabled,
    ...QUERY_TIMES.dashboard,
  });
}

export function useCreditRequestsToDecide(size: number, enabled: boolean) {
  return useQuery({
    queryKey: keyOf("credit-requests", size),
    queryFn: ({ signal }) => listCreditRequestsToDecide(size, signal),
    enabled,
    ...QUERY_TIMES.dashboard,
  });
}
