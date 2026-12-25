import { CUSTOMER_DETAIL_LABELS } from "@/constants/labels-customer-detail";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { PAYMENT_ROUTES, RECEIVABLES_REPORT_PERMISSIONS } from "@/constants/payment";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { PermittedLink } from "@/components/backoffice/PermittedLink";

import { FactFailed, FactLoading } from "./FactState";

import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { CreditPosition } from "@/features/customer/types";

const L = CUSTOMER_DETAIL_LABELS.summary;
const QUIET = "text-ink-tertiary font-normal";

/**
 * What the customer owes, by the names and figures of the customer's debt page, where the first of them leads. A customer
 * who does not buy on credit and owes nothing reads as that one sentence instead of three zeros.
 */
export function debtFacts(
  query: UseQueryResult<CreditPosition, unknown>,
  customerId: string,
): [string, ReactNode][] {
  if (query.isError)
    return [
      [L.debt, <FactFailed key="debt" text={L.debtError} onRetry={() => void query.refetch()} />],
    ];
  if (query.isPending) return [[L.debt, <FactLoading key="debt" label={L.loading} />]];
  const { creditLimit, exposure, availableCredit, currency, hasOverdue, ...late } = query.data;
  const noCredit = <span className={QUIET}>{L.noCredit}</span>;
  if (creditLimit == null && exposure === 0 && !hasOverdue) return [[L.debt, noCredit]];
  return [
    [
      FINANCE_REPORT_LABELS.customer.exposure,
      <PermittedLink
        key="exposure"
        permission={RECEIVABLES_REPORT_PERMISSIONS.viewPage}
        href={PAYMENT_ROUTES.receivablesOf(customerId)}
        className="text-accent-text hover:underline"
      >
        {formatMoney(exposure, currency)}
      </PermittedLink>,
    ],
    [
      L.overdue,
      hasOverdue ? (
        <span key="overdue" className="text-danger">
          {formatMoney(late.overdueAmount ?? 0, currency)}
          {late.oldestOverdueDueDate && (
            <span className="ml-2 text-xs font-normal">
              {L.oldestOverdue(formatDate(late.oldestOverdueDueDate))}
            </span>
          )}
        </span>
      ) : (
        <span key="overdue" className={QUIET}>
          {L.noOverdue}
        </span>
      ),
    ],
    [L.available, availableCredit == null ? noCredit : formatMoney(availableCredit, currency)],
  ];
}
