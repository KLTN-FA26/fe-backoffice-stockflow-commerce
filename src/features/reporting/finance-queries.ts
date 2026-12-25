import { useQuery } from "@tanstack/react-query";

import { FINANCE_LIMITS, FINANCE_QUERY_ROOT } from "@/constants/finance-report";

import { createListQuery, createQueryKeys } from "@/lib/api/query-factory";
import { QUERY_TIMES } from "@/lib/api/query-client";

import {
  fetchFinanceOverview,
  listContractPayments,
  listCustomerReceipts,
  listCustomerReceivables,
  listFinanceInstallments,
  listRejectedEInvoices,
  listUnmatchedBankTransactions,
  listVehicleCosts,
} from "./finance-api";

import type {
  ContractPaymentParams,
  CustomerReceivableParams,
  FinanceInstallmentParams,
  VehicleCostParams,
} from "./finance-api";
import type {
  ContractPaymentRow,
  ContractPaymentsPage,
  DateRange,
  FinanceInstallmentRow,
  FinanceInstallmentsPage,
  VehicleCostRow,
  VehicleCostsPage,
} from "./types";

export const financeKeys = {
  all: [FINANCE_QUERY_ROOT] as const,
  overview: (range: DateRange | null) => [FINANCE_QUERY_ROOT, "overview", range] as const,
  customerReceivable: (customerId: string) =>
    [FINANCE_QUERY_ROOT, "customer-receivable", customerId] as const,
  topCustomers: (size: number) => [FINANCE_QUERY_ROOT, "top-customers", size] as const,
  unmatched: (size: number) => [FINANCE_QUERY_ROOT, "unmatched", size] as const,
  rejectedInvoices: (size: number) => [FINANCE_QUERY_ROOT, "rejected-invoices", size] as const,
  customerReceipts: (customerId: string, size: number) =>
    [FINANCE_QUERY_ROOT, "customer-receipts", customerId, size] as const,
};

const installmentKeys = createQueryKeys<FinanceInstallmentParams>(
  `${FINANCE_QUERY_ROOT}-installments`,
);
const vehicleCostKeys = createQueryKeys<VehicleCostParams>(`${FINANCE_QUERY_ROOT}-vehicle-costs`);
const contractKeys = createQueryKeys<ContractPaymentParams>(`${FINANCE_QUERY_ROOT}-contracts`);

export const useFinanceInstallments = createListQuery<
  FinanceInstallmentRow,
  FinanceInstallmentParams,
  FinanceInstallmentsPage
>(installmentKeys, listFinanceInstallments);
/** What one customer still owes, the nearest due first: the debt page takes both the total and the rows from this one call. */
export function useOpenInstallmentsOf(customerId: string) {
  return useFinanceInstallments({
    set: "OPEN",
    customerId,
    sort: "dueDate,asc",
    page: 0,
    size: FINANCE_LIMITS.customerInstallments,
  });
}
export const useVehicleCosts = createListQuery<VehicleCostRow, VehicleCostParams, VehicleCostsPage>(
  vehicleCostKeys,
  listVehicleCosts,
);
export const useContractPayments = createListQuery<
  ContractPaymentRow,
  ContractPaymentParams,
  ContractPaymentsPage
>(contractKeys, listContractPayments);

/**
 * Mọi con số tổng quan của một kỳ. `range = null` (kỳ tuỳ chọn sai) hoặc không có quyền → không gọi BE: không có con số
 * nào để hiện, màn báo lỗi kỳ / ẩn khối — không bao giờ hiện 0 giả.
 */
export function useFinanceOverview(range: DateRange | null, enabled: boolean) {
  return useQuery({
    queryKey: financeKeys.overview(range),
    queryFn: ({ signal }) => fetchFinanceOverview(range as DateRange, signal),
    enabled: enabled && range !== null,
    ...QUERY_TIMES.dashboard,
  });
}

/** Công nợ MỘT khách từ báo cáo công nợ phải thu; không có dòng = khách không còn nợ sau giao. */
export function useCustomerReceivable(customerId: string, enabled: boolean) {
  const params: CustomerReceivableParams = { customerId, page: 0, size: 1 };
  return useQuery({
    queryKey: financeKeys.customerReceivable(customerId),
    queryFn: ({ signal }) => listCustomerReceivables(params, signal),
    enabled,
    ...QUERY_TIMES.dashboard,
  });
}

/** Top khách theo dư nợ (dư nợ tính hạn mức, giảm dần). */
export function useTopCustomers(size: number, enabled: boolean) {
  const params: CustomerReceivableParams = { sort: "exposure,desc", page: 0, size };
  return useQuery({
    queryKey: financeKeys.topCustomers(size),
    queryFn: ({ signal }) => listCustomerReceivables(params, signal),
    enabled,
    ...QUERY_TIMES.dashboard,
  });
}

export function useUnmatchedBankTransactions(size: number, enabled: boolean) {
  return useQuery({
    queryKey: financeKeys.unmatched(size),
    queryFn: ({ signal }) => listUnmatchedBankTransactions(size, signal),
    enabled,
    ...QUERY_TIMES.dashboard,
  });
}

export function useRejectedEInvoices(size: number, enabled: boolean) {
  return useQuery({
    queryKey: financeKeys.rejectedInvoices(size),
    queryFn: ({ signal }) => listRejectedEInvoices(size, signal),
    enabled,
    ...QUERY_TIMES.dashboard,
  });
}

export function useCustomerReceipts(customerId: string, size: number, enabled: boolean) {
  return useQuery({
    queryKey: financeKeys.customerReceipts(customerId, size),
    queryFn: ({ signal }) => listCustomerReceipts(customerId, size, signal),
    enabled,
    ...QUERY_TIMES.dashboard,
  });
}
