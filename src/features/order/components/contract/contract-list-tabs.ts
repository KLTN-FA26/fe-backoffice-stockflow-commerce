import { CONTRACT_LIST_LABELS } from "@/constants/labels-contract-list";

import type { PageTabItem } from "@/components/shared/PageTabs";

export type ContractTab = keyof typeof CONTRACT_LIST_LABELS.tabs;

/** The part of the list's URL filters a tab stands for (BE `GET /sales-contracts`: `status`, `signByBefore`, `termsReview`). */
export interface ContractTabFilters {
  status: string[];
  signByBefore: string;
  termsReview: string;
}

const NONE: ContractTabFilters = { status: [], signByBefore: "", termsReview: "" };

/**
 * No number on the tabs: `GET /sales-contracts/summary` counts the contracts of every customer whatever the list is narrowed
 * to, and a number next to a list must have the list's scope.
 */
export const CONTRACT_TABS: readonly PageTabItem<ContractTab>[] = (
  Object.keys(CONTRACT_LIST_LABELS.tabs) as ContractTab[]
).map((value) => ({ value, label: CONTRACT_LIST_LABELS.tabs[value] }));

/** `signByBefore` = today: the server reads it as "still waiting for the customer, deadline before that day". */
export function contractTabFilters(tab: ContractTab, today: string): ContractTabFilters {
  switch (tab) {
    case "all":
      return NONE;
    case "draft":
      return { ...NONE, status: ["DRAFT"] };
    case "terms":
      return { ...NONE, termsReview: "PENDING" };
    case "customer":
      return { ...NONE, status: ["SENT"] };
    case "overdue":
      return { ...NONE, signByBefore: today };
    case "company":
      return { ...NONE, status: ["CUSTOMER_SIGNED"] };
    case "signed":
      return { ...NONE, status: ["SIGNED"] };
  }
}

/** The tab the present filters amount to; `null` for a combination no tab stands for (its chips tell what is on). */
export function contractTabOf(filters: ContractTabFilters, today: string): ContractTab | null {
  const same = (tab: ContractTab) => {
    const own = contractTabFilters(tab, today);
    return (
      own.signByBefore === filters.signByBefore &&
      own.termsReview === filters.termsReview &&
      own.status.length === filters.status.length &&
      own.status.every((status) => filters.status.includes(status))
    );
  };
  return CONTRACT_TABS.find((tab) => same(tab.value))?.value ?? null;
}
