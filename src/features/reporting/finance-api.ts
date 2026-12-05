/** Màn tài chính — API (BE `/reports/finance/**`, quyền `reporting-finance:READ`). Parse tại biên; BE kiểm lại quyền. */

import { FINANCE_REPORT_API as API } from "@/constants/finance-report";

import { api } from "@/lib/api/client";

import { parseContract } from "./api";
import {
  contractPaymentsDto,
  customerReceiptsDto,
  customerReceivablesDto,
  financeInstallmentsDto,
  financeOverviewDto,
  urgentBankTransactionsDto,
  urgentEInvoicesDto,
  vehicleCostsDto,
} from "./finance-schemas";

import type { FinanceInstallmentSet } from "@/constants/finance-report";
import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type {
  ContractPaymentsPage,
  CustomerReceipt,
  CustomerReceivable,
  DateRange,
  FinanceInstallmentsPage,
  FinanceOverview,
  UrgentBankTransaction,
  UrgentEInvoice,
  VehicleCostsPage,
} from "./types";

export interface FinanceInstallmentParams extends ListQueryParams {
  set: FinanceInstallmentSet;
  customerId?: string | undefined;
  contractId?: string | undefined;
}

export interface VehicleCostParams extends ListQueryParams, DateRange {}

export interface ContractPaymentParams extends ListQueryParams, DateRange {
  customerId?: string | undefined;
}

export interface CustomerReceivableParams extends ListQueryParams {
  customerId?: string | undefined;
}

/** Bỏ khoá không có giá trị; số trang đánh từ 0. */
function query(params: Record<string, unknown>): URLSearchParams {
  const result = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    result.set(key, String(value));
  }
  return result;
}

/** `GET /reports/finance/overview?from&to` — mọi con số của "Việc của bạn" (Kế toán) và Tổng quan tài chính. */
export async function fetchFinanceOverview(
  range: DateRange,
  signal?: AbortSignal,
): Promise<FinanceOverview> {
  const { data } = await api.get<unknown>(API.overview, { params: query({ ...range }), signal });
  return parseContract(financeOverviewDto, data);
}

/** `GET /reports/finance/installments` — các đợt tạo nên một con số (cùng điều kiện SQL, nên tổng = ô). */
export async function listFinanceInstallments(
  params: FinanceInstallmentParams,
  signal?: AbortSignal,
): Promise<FinanceInstallmentsPage> {
  const { data } = await api.get<unknown>(API.installments, { params: query(params), signal });
  return parseContract(financeInstallmentsDto, data);
}

/** `GET /reports/finance/vehicle-costs?from&to` — chuyến đã bàn giao trong kỳ, mới bàn giao trước. */
export async function listVehicleCosts(
  params: VehicleCostParams,
  signal?: AbortSignal,
): Promise<VehicleCostsPage> {
  const { data } = await api.get<unknown>(API.vehicleCosts, { params: query(params), signal });
  return parseContract(vehicleCostsDto, data);
}

/** `GET /reports/finance/contracts?from&to` — hợp đồng ký trong kỳ, số liệu tính đến hôm nay. */
export async function listContractPayments(
  params: ContractPaymentParams,
  signal?: AbortSignal,
): Promise<ContractPaymentsPage> {
  const { data } = await api.get<unknown>(API.contracts, { params: query(params), signal });
  return parseContract(contractPaymentsDto, data);
}

/** `GET /reports/receivables` — một khách (`customerId`) hoặc top khách theo dư nợ (`sort=exposure,desc`). */
export async function listCustomerReceivables(
  params: CustomerReceivableParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<CustomerReceivable>> {
  const { data } = await api.get<unknown>(API.receivables, { params: query(params), signal });
  return parseContract(customerReceivablesDto, data);
}

/** `GET /bank-transactions?status=RECEIVED,NEEDS_REVIEW` — tiền về chưa khớp đợt. */
export async function listUnmatchedBankTransactions(
  size: number,
  signal?: AbortSignal,
): Promise<PaginatedResponse<UrgentBankTransaction>> {
  const params = query({ status: "RECEIVED,NEEDS_REVIEW", page: 0, size });
  const { data } = await api.get<unknown>(API.bankTransactions, { params, signal });
  return parseContract(urgentBankTransactionsDto, data);
}

/** `GET /einvoices?status=REJECTED` — hoá đơn bị từ chối. */
export async function listRejectedEInvoices(
  size: number,
  signal?: AbortSignal,
): Promise<PaginatedResponse<UrgentEInvoice>> {
  const params = query({ status: "REJECTED", page: 0, size });
  const { data } = await api.get<unknown>(API.einvoices, { params, signal });
  return parseContract(urgentEInvoicesDto, data);
}

/** `GET /payment-receipts?customerId=` — phiếu thu còn hiệu lực của một khách kèm giao dịch SePay. */
export async function listCustomerReceipts(
  customerId: string,
  size: number,
  signal?: AbortSignal,
): Promise<PaginatedResponse<CustomerReceipt>> {
  const params = query({ customerId, status: "RECORDED", page: 0, size });
  const { data } = await api.get<unknown>(API.receipts, { params, signal });
  return parseContract(customerReceiptsDto, data);
}
