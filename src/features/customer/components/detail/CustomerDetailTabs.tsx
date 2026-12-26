"use client";

import { parseAsString, useQueryState } from "nuqs";

import { CUSTOMER_DETAIL_LABELS } from "@/constants/labels-customer-detail";
import { useSectionLink } from "@/hooks/use-section-link";
import { useSalesOwnerAccess } from "@/lib/references/sales-owner-queries";
import {
  CUSTOMER_SECTION_TABS,
  customerParts,
  customerTabOf,
  customerTabs,
  historyNamedBy,
} from "@/features/customer/detail-tabs";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { CustomerMoneyTab } from "./CustomerMoneyTab";
import { CustomerProfileTab } from "./CustomerProfileTab";
import { CustomerQuotesTab } from "./CustomerQuotesTab";
import { CustomerRequestsTab } from "./CustomerRequestsTab";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { CustomerSlots, CustomerTab } from "@/features/customer/detail-tabs";
import type { Customer } from "@/features/customer/types";

const ID_PREFIX = "customer-detail";
const NO_SLOTS: CustomerSlots = {};

/**
 * Everything of the customer, in the tabs of `detail-tabs.ts` (backoffice-erp-ui B12); the open one is in the address
 * (`?tab=`). The page opens on what runs with the customer now, or on "Hồ sơ" while they have yet to activate their
 * account. A link that asks for one of the two dialogs opens the tab that holds it.
 */
export function CustomerDetailTabs({
  customer,
  can,
  slots = NO_SLOTS,
}: {
  customer: Customer;
  can: (permission: PermissionCode) => boolean;
  slots?: CustomerSlots;
}) {
  const { customerId, status } = customer;
  const { mayAct } = useSalesOwnerAccess(customerId);
  const parts = customerParts({ can, mayAct, slots });
  const tabs = customerTabs(parts);
  const [param, setParam] = useQueryState("tab", parseAsString);
  const [legalEdit, setLegalEdit] = useQueryState("legalProfile", parseAsString);
  const [creditEdit, setCreditEdit] = useQueryState("creditProfile", parseAsString);
  const openTab = (tab: CustomerTab) => void setParam(tab);
  // The dialog never opens for someone who may only read, so nothing else would take its request out of the address
  const pressTab = (tab: CustomerTab) => {
    if (legalEdit) void setLegalEdit(null);
    if (creditEdit) void setCreditEdit(null);
    openTab(tab);
  };
  useSectionLink(CUSTOMER_SECTION_TABS, openTab);

  const asked: CustomerTab | null = creditEdit
    ? "money"
    : legalEdit
      ? "profile"
      : customerTabOf(param);
  const first = status === "PENDING_ACTIVATION" ? "profile" : tabs[0];
  const current = asked && tabs.includes(asked) ? asked : first;
  return (
    <>
      <PageTabs
        tabs={tabs.map((value) => ({ value, label: CUSTOMER_DETAIL_LABELS.tabs[value] }))}
        value={current}
        onChange={pressTab}
        idPrefix={ID_PREFIX}
        ariaLabel={CUSTOMER_DETAIL_LABELS.tabsLabel}
      />
      <PageTabPanel idPrefix={ID_PREFIX} value={current}>
        {current === "orders" && slots.orders?.(customerId)}
        {current === "contracts" && slots.contracts?.(customerId)}
        {current === "quotes" && <CustomerQuotesTab customerId={customerId} />}
        {current === "requests" && (
          <CustomerRequestsTab customerId={customerId} parts={parts} slots={slots} />
        )}
        {current === "money" && (
          <CustomerMoneyTab
            customerId={customerId}
            customerName={customer.fullName}
            can={can}
            parts={parts}
            slots={slots}
          />
        )}
        {current === "sales-history" && slots.salesHistory?.(customerId)}
        {current === "profile" && (
          <CustomerProfileTab customer={customer} can={can} openHistory={historyNamedBy(param)} />
        )}
      </PageTabPanel>
    </>
  );
}
