"use client";

import { CUSTOMER_FALLBACK_LABEL, CUSTOMER_PERMISSIONS } from "@/constants";
import { PAYMENT_RECEIPT_PERMISSIONS, RECEIVABLES_REPORT_PERMISSIONS } from "@/constants/payment";
import { REPORTING_FINANCE_PERMISSIONS } from "@/constants/permissions";

import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useCustomerRef } from "@/lib/references/customer-lookup";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { useCustomerReceivable } from "../../finance-queries";

import { CustomerAging } from "./CustomerAging";
import { CustomerDebtHeader } from "./CustomerDebtHeader";
import { CustomerInstallments } from "./CustomerInstallments";
import { CustomerReceipts } from "./CustomerReceipts";
import { DebtBar } from "./DebtBar";

import type { ReactNode } from "react";

interface CustomerDebtViewProps {
  customerId: string;
  /** "Đối chiếu công nợ" of the payment module, brought in by the page; absent for whoever may not draw it up. */
  reconciliation?: ((customerName: string) => ReactNode) | undefined;
}

function Content({ customerId, reconciliation }: CustomerDebtViewProps) {
  const canDebt = useCan(RECEIVABLES_REPORT_PERMISSIONS.read);
  const canFinance = useCan(REPORTING_FINANCE_PERMISSIONS.read);
  const canReport = useCan(REPORTING_FINANCE_PERMISSIONS.viewPage) && canFinance;
  const canReceipts = useCan(PAYMENT_RECEIPT_PERMISSIONS.read);
  const canCustomer = useCan(CUSTOMER_PERMISSIONS.read);
  const receivable = useCustomerReceivable(customerId, canDebt);
  const reading = canDebt && receivable.isPending;
  const row = receivable.data?.items[0];
  // The report names a customer only while they owe something: otherwise the name comes from the customer
  const named = useCustomerRef(customerId, canCustomer && !reading && !row?.customerName);
  const known = row?.customerName ?? named.data?.fullName ?? row?.customerCode;
  useBreadcrumbLabel(customerId, known ?? undefined);
  if (reading || named.isLoading) return <PageSkeleton variant="detail" />;
  const name = known ?? CUSTOMER_FALLBACK_LABEL;
  return (
    <div className="surface-soft surface-compact space-y-4">
      <CustomerDebtHeader
        customerId={customerId}
        name={name}
        row={row}
        reconciliation={reconciliation?.(name)}
      />
      {canFinance && <DebtBar customerId={customerId} />}
      {canDebt && (
        <CustomerAging customerId={customerId} query={receivable} canReport={canReport} />
      )}
      {canFinance && <CustomerInstallments customerId={customerId} canReport={canReport} />}
      {canReceipts && <CustomerReceipts customerId={customerId} />}
    </div>
  );
}

/**
 * Công nợ MỘT khách (duyệt 05/12): tên, MST, hạn mức, dư nợ tính hạn mức (% hạn mức), thanh quá hạn / đến hạn 7 ngày, tuổi nợ 5
 * nhóm (`GET /reports/receivables?customerId=`, sửa lỗi gộp 61–90 với > 90), đợt chưa thu theo hạn
 * (`/reports/finance/installments?set=OPEN&customerId=`) và tiền đã thu kèm dữ liệu SePay. Mỗi khối theo quyền của chính nó.
 * Cổng trang: `reporting-receivables:VIEW_PAGE` (như danh sách công nợ).
 */
export function CustomerDebtView(props: CustomerDebtViewProps) {
  return (
    <PermissionBoundary permissions={[RECEIVABLES_REPORT_PERMISSIONS.viewPage]}>
      <Content {...props} />
    </PermissionBoundary>
  );
}
