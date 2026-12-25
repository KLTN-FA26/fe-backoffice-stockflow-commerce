"use client";

import { CUSTOMER_LEGAL_PROFILE_PERMISSIONS, CUSTOMER_PERMISSIONS } from "@/constants";
import { CUSTOMER_DETAIL_LABELS } from "@/constants/labels-customer-detail";
import { SALES_OWNER_LABELS } from "@/constants/labels-sales-owner";
import { SALES_OWNER_PERMISSIONS } from "@/constants/sales-owner";
import { useSalesOwnerDetail } from "@/lib/references/sales-owner";
import { canResendInvitation, canViewInvitation } from "@/features/customer/lifecycle";
import { CollapsibleRow } from "@/components/shared/MoreToggle";

import { ContactsSection } from "./ContactsSection";
import { InvitationCard } from "./InvitationCard";
import { LegalProfileCard } from "./LegalProfileCard";
import { SalesOwnerHistory } from "./SalesOwnerHistory";
import { StatusHistoryCard } from "./StatusHistoryCard";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { Customer } from "@/features/customer/types";

/**
 * The customer as a company: people, legal particulars, the portal account, and what changed over time (closed until
 * asked for). While the customer has yet to accept the invitation, the invitation is the work: it comes first. UI-only:
 * Backend phải re-check.
 */
export function CustomerProfileTab({
  customer,
  can,
  openHistory,
}: {
  customer: Customer;
  can: (permission: PermissionCode) => boolean;
  /** The history an older address names: that row is open from the start. */
  openHistory: "status" | "owner" | null;
}) {
  const { customerId, status } = customer;
  const canReadOwner = can(SALES_OWNER_PERMISSIONS.read);
  // The BE answers `null` where it keeps no owner for the customer: then there is no history either.
  const owner = useSalesOwnerDetail(customerId, canReadOwner);
  const pending = status === "PENDING_ACTIVATION";
  const portal = canViewInvitation(can) && (
    <InvitationCard customerId={customerId} canResend={canResendInvitation(status, can)} />
  );
  return (
    <div className="space-y-5">
      {pending && portal}
      {/* B2: người liên hệ — đọc `customer-customers:READ`, ghi `customer-customers:UPDATE` */}
      <ContactsSection
        customerId={customerId}
        canRead={can(CUSTOMER_PERMISSIONS.read)}
        canUpdate={can(CUSTOMER_PERMISSIONS.update)}
      />
      {/* Sửa hồ sơ pháp lý: `customer-legal-profiles:UPDATE` — Kế toán không còn mã này (QUYET-DINH F1), vẫn đọc được */}
      <LegalProfileCard
        customerId={customerId}
        customer={customer}
        canRead={can(CUSTOMER_LEGAL_PROFILE_PERMISSIONS.read)}
        canUpdate={can(CUSTOMER_LEGAL_PROFILE_PERMISSIONS.update)}
      />
      {!pending && portal}
      <CollapsibleRow
        title={CUSTOMER_DETAIL_LABELS.statusHistory}
        defaultOpen={openHistory === "status"}
      >
        <StatusHistoryCard customerId={customerId} />
      </CollapsibleRow>
      {canReadOwner && owner.data != null && (
        <CollapsibleRow
          title={SALES_OWNER_LABELS.history.tab}
          defaultOpen={openHistory === "owner"}
        >
          <SalesOwnerHistory customerId={customerId} />
        </CollapsibleRow>
      )}
    </div>
  );
}
