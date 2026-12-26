"use client";

import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { PAYMENT_INSTALLMENT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";

import { useCan } from "@/lib/auth/components/Can";

import { PanelLink, QueryPanel } from "@/components/shared/QueryPanel";

import { agingRows, customerAgingHref } from "../../finance-selectors";

import { AgingRows } from "./AgingRows";

import type { UseQueryResult } from "@tanstack/react-query";
import type { PaginatedResponse } from "@/lib/api/query-factory";
import type { CustomerReceivable } from "../../types";

const L = FINANCE_REPORT_LABELS.customer;

/** Chỉ nhóm có tiền (chủ dự án duyệt 23/12/2026); đợt trả khi ký quá hạn là một dòng riêng để khớp với "Quá hạn" ở trên. */
function agingOf(row: CustomerReceivable) {
  return agingRows(
    {
      notYetDue: row.notYetDue ?? 0,
      overdue1To30: row.overdue1To30 ?? 0,
      overdue31To60: row.overdue31To60 ?? 0,
      overdue61To90: row.overdue61To90 ?? 0,
      overdueOver90: row.overdueOver90 ?? 0,
    },
    row.signingOverdue ?? 0,
  ).filter((bucket) => bucket.amount > 0);
}

/**
 * How old the customer's debt is. A viewer who may not open the lists of the finance report reads the groups as text and
 * goes on to the installments still owed, a list they may open.
 */
export function CustomerAging({
  customerId,
  query,
  canReport,
}: {
  customerId: string;
  query: UseQueryResult<PaginatedResponse<CustomerReceivable>, unknown>;
  canReport: boolean;
}) {
  const canInstallments = useCan(PAYMENT_INSTALLMENT_PERMISSIONS.viewPage);
  const row = query.data?.items[0];
  const rows = row ? agingOf(row) : [];
  const may = { openReport: canReport, openInstallments: canInstallments };
  return (
    <QueryPanel
      title={L.agingTitle}
      flush={false}
      query={query}
      failed={FINANCE_REPORT_LABELS.loadError}
      empty={rows.length === 0 && L.noDebt}
      actions={
        !canReport &&
        canInstallments &&
        rows.length > 0 && (
          <PanelLink href={PAYMENT_ROUTES.installments.owingByCustomer(customerId)}>
            {L.owing}
          </PanelLink>
        )
      }
    >
      <AgingRows rows={rows} hrefFor={(bucket) => customerAgingHref(bucket, customerId, may)} />
    </QueryPanel>
  );
}
