"use client";

import { useState } from "react";

import { ADMIN_ROUTES, CUSTOMER_PERMISSIONS, VARIANT_PERMISSIONS } from "@/constants";
import { useCan, usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { useCustomer } from "@/features/customer/queries";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { CUSTOMER_COPY } from "./copy";
import { CustomerDetailTabs } from "./detail/CustomerDetailTabs";
import { CustomerEditDialog } from "./detail/CustomerEditDialog";
import { CustomerLifecycle } from "./detail/CustomerLifecycle";
import { CustomerObjectHeader } from "./detail/CustomerObjectHeader";
import { CustomerSkusCard } from "./detail/CustomerSkusCard";
import { CustomerSummary } from "./detail/CustomerSummary";

import type { CustomerSlots } from "@/features/customer/detail-tabs";

interface CustomerDetailProps {
  id: string;
  slots?: CustomerSlots;
}

function CustomerDetailContent({ id, slots }: CustomerDetailProps) {
  const canRead = useCan(CUSTOMER_PERMISSIONS.read);
  const can = usePermissionChecker();
  const query = useCustomer(id, { enabled: canRead });
  const [editOpen, setEditOpen] = useState(false);
  useBreadcrumbLabel(id, query.data?.fullName);

  const back = { href: ADMIN_ROUTES.customers.list };
  if (!canRead)
    return <LoadErrorState error={null} kind="no-read" copy={CUSTOMER_COPY} back={back} />;
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={CUSTOMER_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (query.isPending) return <PageSkeleton variant="detail" />;

  const customer = query.data;

  return (
    // Object page ERP (backoffice-erp-ui B10, B11c): đầu trang (tên, liên hệ) → một dòng phụ trách và công nợ → bảng SKU
    // riêng hiện thẳng (dữ liệu dùng nhiều nhất) → các tab.
    <div className="surface-soft surface-compact">
      <CustomerObjectHeader
        customer={customer}
        can={can}
        onEdit={can(CUSTOMER_PERMISSIONS.update) ? () => setEditOpen(true) : undefined}
      />
      <CustomerLifecycle status={customer.status} />
      <CustomerSummary customer={customer} can={can} />
      <CustomerSkusCard
        customerId={customer.customerId}
        canRead={can(VARIANT_PERMISSIONS.read)}
        canBlock={can(VARIANT_PERMISSIONS.update)}
        canApprove={can(VARIANT_PERMISSIONS.approve)}
      />
      <CustomerDetailTabs customer={customer} can={can} slots={slots} />
      <CustomerEditDialog customer={customer} open={editOpen} onOpenChange={setEditOpen} />
    </div>
  );
}

/** `slots`: the lists of other modules filtered by this customer, passed in by `CustomerDetailWithCredits`. */
export function CustomerDetail({ id, slots }: CustomerDetailProps) {
  return (
    <PermissionBoundary permissions={[CUSTOMER_PERMISSIONS.viewPage]}>
      <CustomerDetailContent id={id} slots={slots} />
    </PermissionBoundary>
  );
}
