"use client";

import { BANK_TRANSACTION_PERMISSIONS } from "@/constants/bank-transaction";
import { CREDIT_REQUEST_PERMISSIONS, CREDIT_REQUEST_ROUTES } from "@/constants/credit-request";
import { EINVOICE_PERMISSIONS } from "@/constants/einvoice";
import { FINANCE_LIMITS as LIMITS } from "@/constants/finance-report";
import { PAYMENT_SCHEDULE_PERMISSIONS } from "@/constants/permissions";
import { ADMIN_ROUTES } from "@/constants/routes";

import { useCan } from "@/lib/auth/components/Can";

import { useFinanceInstallments } from "../../finance-queries";
import {
  installmentsHref,
  rejectedInvoicesHref,
  unmatchedBankHref,
  withQuery,
} from "../../finance-selectors";
import {
  useCreditRequestsToDecide,
  useRejectedEInvoices,
  useSchedulesToApprove,
  useUnmatchedBankTransactions,
} from "../../urgent-queries";
import {
  bankRow,
  creditRequestRow,
  installmentRow,
  invoiceRow,
  longestWaits,
  requestedAt,
  scheduleRow,
} from "../../urgent-rows";

import type { UseQueryResult } from "@tanstack/react-query";
import type { UrgentKind, UrgentRow } from "../../urgent-rows";

/** One kind of thing to do: its rows on this table, how many there are in all and where the rest of them are listed. */
export interface UrgentSource {
  readonly kind: UrgentKind;
  readonly rows: readonly UrgentRow[];
  readonly total: number;
  readonly listHref: string;
  readonly query: Pick<UseQueryResult, "isPending" | "isError" | "refetch">;
}

/**
 * The kinds the viewer may handle, in the order they are listed: money and papers first (owner, 05/12), then what waits
 * for the accountant's approval (owner, 25/12). A kind they have no right to is left out and never asked of the BE, by the
 * same rights as its row among the work cards. UI only: the BE checks each right again.
 */
export function useUrgentToday(): UrgentSource[] {
  const canBank = useCan(BANK_TRANSACTION_PERMISSIONS.read);
  const canInvoice = useCan(EINVOICE_PERMISSIONS.read);
  const readsSchedules = useCan(PAYMENT_SCHEDULE_PERMISSIONS.read);
  const approvesSchedules = useCan(PAYMENT_SCHEDULE_PERMISSIONS.approve);
  const readsRequests = useCan(CREDIT_REQUEST_PERMISSIONS.read);
  const decidesRequests = useCan(CREDIT_REQUEST_PERMISSIONS.approve);
  const canSchedule = readsSchedules && approvesSchedules;
  const canRequest = readsRequests && decidesRequests;

  const bank = useUnmatchedBankTransactions(LIMITS.urgentBankTransactions, canBank);
  const overdue = useFinanceInstallments({
    set: "OVERDUE",
    sort: "daysOverdue,desc",
    page: 0,
    size: LIMITS.urgentInstallments,
  });
  const invoices = useRejectedEInvoices(LIMITS.urgentEInvoices, canInvoice);
  const schedules = useSchedulesToApprove(LIMITS.urgentApprovalsRead, canSchedule);
  const requests = useCreditRequestsToDecide(LIMITS.urgentApprovalsRead, canRequest);

  const sources: (UrgentSource & { allowed: boolean })[] = [
    {
      kind: "bank",
      allowed: canBank,
      query: bank,
      rows: (bank.data?.items ?? []).map(bankRow),
      total: bank.data?.totalElements ?? 0,
      listHref: unmatchedBankHref(),
    },
    {
      kind: "installment",
      allowed: true,
      query: overdue,
      rows: (overdue.data?.items ?? []).slice(0, LIMITS.urgentInstallments).map(installmentRow),
      total: overdue.data?.totalElements ?? 0,
      listHref: installmentsHref("OVERDUE"),
    },
    {
      kind: "invoice",
      allowed: canInvoice,
      query: invoices,
      rows: (invoices.data?.items ?? []).map(invoiceRow),
      total: invoices.data?.totalElements ?? 0,
      listHref: rejectedInvoicesHref(),
    },
    {
      kind: "schedule",
      allowed: canSchedule,
      query: schedules,
      rows: longestWaits(
        schedules.data?.items ?? [],
        (item) => item.schedule.setAt,
        LIMITS.urgentApprovals,
      ).map((item) => scheduleRow(item, schedules.dataUpdatedAt)),
      total: schedules.data?.totalElements ?? 0,
      listHref: withQuery(ADMIN_ROUTES.paymentSchedules, { awaitingApproval: "true" }),
    },
    {
      kind: "creditRequest",
      allowed: canRequest,
      query: requests,
      rows: longestWaits(requests.data?.items ?? [], requestedAt, LIMITS.urgentApprovals).map(
        (item) => creditRequestRow(item, requests.dataUpdatedAt),
      ),
      total: requests.data?.totalElements ?? 0,
      listHref: withQuery(CREDIT_REQUEST_ROUTES.list, { status: "PENDING_APPROVAL" }),
    },
  ];
  return sources.filter((source) => source.allowed);
}
