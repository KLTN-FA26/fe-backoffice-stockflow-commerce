"use client";

import { useState } from "react";

import { CREDIT_PROFILE_PERMISSIONS } from "@/constants";
import { CUSTOMER_DETAIL_LABELS } from "@/constants/labels-customer-detail";
import { SALES_OWNER_LABELS } from "@/constants/labels-sales-owner";
import { SALES_OWNER_PERMISSIONS } from "@/constants/sales-owner";
import { formatDate } from "@/lib/format/date";
import { useSalesOwnerDetail } from "@/lib/references/sales-owner";
import { useCreditPosition } from "@/features/customer/queries";
import { ChangeSalesOwnerDialog } from "@/components/backoffice/ChangeSalesOwnerDialog";
import { Notice } from "@/components/shared/Notice";
import { InlineFacts } from "@/components/shared/ObjectPage";

import { debtFacts } from "./debt-facts";
import { ownerFacts } from "./owner-facts";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { Customer } from "@/features/customer/types";

/**
 * The line under the customer's name: who looks after them (BR-S01, BR-S07, BR-S08) and what they owe against their limit
 * (`GET /orders/credit-position`, computed as the page opens: 15 BR-10). Each fact is there only for whoever may read it,
 * and only while the BE has something to say. UI-only: Backend phải re-check.
 */
export function CustomerSummary({
  customer,
  can,
}: {
  customer: Customer;
  can: (permission: PermissionCode) => boolean;
}) {
  const { customerId, fullName } = customer;
  const canReadOwner = can(SALES_OWNER_PERMISSIONS.read);
  const canReadDebt = can(CREDIT_PROFILE_PERMISSIONS.read);
  const owner = useSalesOwnerDetail(customerId, canReadOwner);
  const debt = useCreditPosition(customerId, canReadDebt);
  const [changing, setChanging] = useState(false);
  const onChange = can(SALES_OWNER_PERMISSIONS.update) ? () => setChanging(true) : undefined;
  const cover = owner.data?.cover;
  return (
    <>
      <InlineFacts
        label={CUSTOMER_DETAIL_LABELS.summary.label}
        facts={[
          ...(canReadOwner ? ownerFacts(owner, onChange) : []),
          ...(canReadDebt ? debtFacts(debt, customerId) : []),
        ]}
      />
      {cover && (
        <Notice tone="info" className="mb-5">
          {SALES_OWNER_LABELS.card.coverLine(
            cover.name ?? "—",
            cover.until ? formatDate(cover.until) : null,
          )}
        </Notice>
      )}
      {changing && (
        <ChangeSalesOwnerDialog
          customerId={customerId}
          customerName={fullName}
          assign={!!owner.data && owner.data.state !== "ASSIGNED"}
          defaultReason={owner.data?.state === "NEEDS_ASSIGNMENT" ? "STAFF_LEFT" : ""}
          onClose={() => setChanging(false)}
        />
      )}
    </>
  );
}
