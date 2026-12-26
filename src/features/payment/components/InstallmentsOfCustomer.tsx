"use client";

import { EINVOICE_PERMISSIONS, EINVOICE_ROUTES } from "@/constants/einvoice";
import { CUSTOMER_RELATED_LABELS } from "@/constants/labels-customer-related";
import { PAYMENT_INSTALLMENT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";
import { usePermissionChecker } from "@/lib/auth/components/Can";
import {
  RelatedDocumentsTable,
  useRelatedPaging,
} from "@/components/backoffice/RelatedDocumentsTable";
import { PanelLink } from "@/components/shared/QueryPanel";

import { useInstallments } from "../queries";
import { buildInstallmentColumns } from "./installment-columns";

const L = CUSTOMER_RELATED_LABELS.installments;

/**
 * What a customer has to pay now: the installments whose milestone has come and that are not fully paid
 * (`GET /installments?owing=true&customerId=`), earliest due date first, with the ways to every installment and to the
 * invoices of the same customer. UI-only: Backend phải re-check (`payment-installments:READ`).
 */
export function InstallmentsOfCustomer({ customerId }: { customerId: string }) {
  const can = usePermissionChecker();
  const canRead = can(PAYMENT_INSTALLMENT_PERMISSIONS.read);
  const paging = useRelatedPaging("installmentsPage");
  const query = useInstallments(
    { customerId, owing: true, sort: "dueDate,asc", page: paging.page, size: paging.size },
    { enabled: canRead },
  );
  if (!canRead) return null;
  return (
    <RelatedDocumentsTable
      title={L.title}
      query={query}
      columns={buildInstallmentColumns(undefined, ["customer", "reduced", "milestone", "batch"])}
      rowKey={(row) => row.installmentId}
      copy={L}
      listHref={PAYMENT_ROUTES.installments.byCustomer(customerId)}
      actions={
        can(EINVOICE_PERMISSIONS.viewPage) && (
          <PanelLink href={EINVOICE_ROUTES.ofCustomer(customerId)}>{L.invoices}</PanelLink>
        )
      }
      onPageChange={paging.onPageChange}
      onPageSizeChange={paging.onPageSizeChange}
    />
  );
}
