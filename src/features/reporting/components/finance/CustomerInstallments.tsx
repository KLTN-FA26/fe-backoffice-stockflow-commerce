"use client";

import { useRouter } from "next/navigation";

import { FINANCE_LIMITS } from "@/constants/finance-report";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { PAYMENT_INSTALLMENT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";

import { useCan } from "@/lib/auth/components/Can";

import { DataTable } from "@/components/shared/DataTable";
import { PanelLink, QueryPanel } from "@/components/shared/QueryPanel";

import { useOpenInstallmentsOf } from "../../finance-queries";
import { installmentsHref } from "../../finance-selectors";

import { INSTALLMENT_REPORT_COLUMNS as REPORT } from "./installment-cells";

const L = FINANCE_REPORT_LABELS.customer;

/** One customer: the installment names the row, everything else reads as on the other lists of installments. */
const COLUMNS = [
  REPORT.installment,
  REPORT.status,
  REPORT.deal,
  REPORT.dueDate,
  REPORT.outstanding,
];

/**
 * Đợt chưa thu của khách theo hạn tăng dần (`set=OPEN&customerId`); bấm dòng → chi tiết đợt. Khách còn nợ nhiều đợt hơn số
 * dòng hiện ở đây thì có đường sang danh sách đủ.
 */
export function CustomerInstallments({
  customerId,
  canReport,
}: {
  customerId: string;
  canReport: boolean;
}) {
  const router = useRouter();
  const canOpen = useCan(PAYMENT_INSTALLMENT_PERMISSIONS.viewPage);
  const query = useOpenInstallmentsOf(customerId);
  const rows = query.data?.items ?? [];
  const total = query.data?.totalElements;
  return (
    <QueryPanel
      title={L.installmentsTitle}
      count={total}
      query={query}
      failed={FINANCE_REPORT_LABELS.loadError}
      empty={rows.length === 0 && L.noInstallments}
      actions={
        canReport &&
        total !== undefined &&
        total > rows.length && (
          <PanelLink href={installmentsHref("OPEN", { customerId })}>
            {L.seeAllInstallments(total)}
          </PanelLink>
        )
      }
    >
      <DataTable
        columns={COLUMNS}
        data={rows}
        rowKey={(row) => row.id}
        label={L.installmentsTitle}
        onRowClick={
          canOpen ? (row) => router.push(PAYMENT_ROUTES.installments.detail(row.id)) : undefined
        }
        pageSize={FINANCE_LIMITS.customerInstallments}
      />
    </QueryPanel>
  );
}
