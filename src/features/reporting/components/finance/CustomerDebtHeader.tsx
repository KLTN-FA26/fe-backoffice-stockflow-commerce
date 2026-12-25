"use client";

import { FileText, UserRound } from "lucide-react";

import { ADMIN_ROUTES, CUSTOMER_PERMISSIONS } from "@/constants";
import { EINVOICE_PERMISSIONS, EINVOICE_ROUTES } from "@/constants/einvoice";
import { TAX_CODE_PATTERN } from "@/constants/finance-report";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";

import { usePermissionChecker } from "@/lib/auth/components/Can";
import { formatMoney } from "@/lib/format/money";

import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";
import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";
import { InlineFacts, ObjectHeader } from "@/components/shared/ObjectPage";

import { limitPercent, taxCodeOf } from "../../finance-selectors";

import type { ReactNode } from "react";
import type { CustomerReceivable } from "../../types";

const L = FINANCE_REPORT_LABELS.customer;

const limitText = (limit: CustomerReceivable["creditLimit"]) =>
  limit == null ? L.noCreditLimit : formatMoney(limit, "VND");

/**
 * Whose debt this is and how much of the credit limit it takes. The report holds a row only for a customer who still owes:
 * without one the limit is not known here, so the two figures are left out rather than said to be missing.
 */
export function CustomerDebtHeader({
  customerId,
  name,
  row,
  reconciliation,
}: {
  customerId: string;
  name: string;
  row: CustomerReceivable | undefined;
  /** "Đối chiếu công nợ", brought in by the page; absent for a viewer who may not draw it up. */
  reconciliation?: ReactNode;
}) {
  const can = usePermissionChecker();
  const tax = taxCodeOf(row?.customerCode, TAX_CODE_PATTERN);
  const exposure = row && (row.exposure ?? row.receivable);
  const percent = limitPercent(exposure, row?.creditLimit);
  const openCustomer = can(CUSTOMER_PERMISSIONS.read) && (
    <ActionTrigger
      icon={UserRound}
      label={L.openCustomer}
      href={ADMIN_ROUTES.customers.detail(customerId)}
    />
  );
  const openInvoices = can(EINVOICE_PERMISSIONS.viewPage) && (
    <ActionTrigger
      icon={FileText}
      label={L.invoices}
      href={EINVOICE_ROUTES.ofCustomer(customerId)}
    />
  );
  return (
    <>
      <ObjectHeader
        name={name}
        status={null}
        meta={
          tax && (
            <span>
              {L.taxCode} <span className={FACT_CODE_CLASS}>{tax}</span>
            </span>
          )
        }
        actions={
          <ObjectActions
            split
            menuLabel={L.moreActions}
            primary={reconciliation || openCustomer}
            hasMenu={(!!reconciliation && !!openCustomer) || !!openInvoices}
          >
            {reconciliation && openCustomer}
            {openInvoices}
          </ObjectActions>
        }
      />
      <InlineFacts
        label={L.figures}
        facts={[
          [
            L.exposure,
            exposure === undefined ? null : (
              <>
                {formatMoney(exposure, "VND")}
                {percent !== null && (
                  <span className="text-ink-tertiary font-normal">
                    {" "}
                    ({L.exposureOfLimit(percent)})
                  </span>
                )}
              </>
            ),
          ],
          [L.creditLimit, row ? limitText(row.creditLimit) : null],
        ]}
      />
    </>
  );
}
