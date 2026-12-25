"use client";

import { CONTRACT_LIST_LABELS } from "@/constants/labels-contract-list";

import { PageTabs } from "@/components/shared/PageTabs";

import { CONTRACT_TABS, contractTabFilters } from "./contract-list-tabs";

import type { ContractTab } from "./contract-list-tabs";
import type { useContractListFilters } from "./contract-list-filters";

export const CONTRACT_TAB_IDS = "contract-queue";

/** The queues of the contracts list: one press instead of opening "Bộ lọc". A tab only sets the URL filters that were there. */
export function ContractStatusTabs({
  filters,
}: {
  filters: ReturnType<typeof useContractListFilters>;
}) {
  return (
    <PageTabs<ContractTab | "custom">
      inline
      tabs={CONTRACT_TABS}
      value={filters.tab ?? "custom"}
      idPrefix={CONTRACT_TAB_IDS}
      ariaLabel={CONTRACT_LIST_LABELS.tabsLabel}
      onChange={(next) => {
        if (next !== "custom") filters.set(contractTabFilters(next, filters.today));
      }}
    />
  );
}
