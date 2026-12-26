/** The lists behind "Cần xử lý hôm nay": the BE checks each one's own READ right again. Parsed at the boundary. */

import { FINANCE_REPORT_API as API } from "@/constants/finance-report";

import { api } from "@/lib/api/client";

import { parseContract } from "./api";
import { query } from "./finance-api";
import {
  urgentBankTransactionsDto,
  urgentCreditRequestsDto,
  urgentEInvoicesDto,
  urgentSchedulesDto,
} from "./urgent-schemas";

import type { PaginatedResponse } from "@/lib/api/query-factory";
import type {
  UrgentBankTransaction,
  UrgentCreditRequest,
  UrgentEInvoice,
  UrgentSchedule,
} from "./types";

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

/** `GET /customers/payment-schedules?awaitingApproval=true` — the one changed last first. */
export async function listSchedulesToApprove(
  size: number,
  signal?: AbortSignal,
): Promise<PaginatedResponse<UrgentSchedule>> {
  const params = query({ awaitingApproval: "true", page: 0, size });
  const { data } = await api.get<unknown>(API.paymentSchedules, { params, signal });
  return parseContract(urgentSchedulesDto, data);
}

/** `GET /credit-requests?status=PENDING_APPROVAL` — the one changed last first. */
export async function listCreditRequestsToDecide(
  size: number,
  signal?: AbortSignal,
): Promise<PaginatedResponse<UrgentCreditRequest>> {
  const params = query({ status: "PENDING_APPROVAL", page: 0, size });
  const { data } = await api.get<unknown>(API.creditRequests, { params, signal });
  return parseContract(urgentCreditRequestsDto, data);
}
