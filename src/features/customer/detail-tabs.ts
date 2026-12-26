/**
 * Customer: the parts of the detail page and who sees them, the tab each part is in, and what an address may name (a tab,
 * a tab of the page before its tabs were brought together, a section).
 */

import {
  CREDIT_PROFILE_PERMISSIONS,
  CUSTOMER_HISTORY_PERMISSIONS,
  CUSTOMER_SECTIONS,
  DESIGN_QUOTE_REQUEST_PERMISSIONS,
  ORDER_PERMISSIONS,
  PAYMENT_REFUND_PERMISSIONS,
  PRICING_REQUEST_PERMISSIONS,
  QUOTE_PERMISSIONS,
} from "@/constants";
import { CREDIT_REQUEST_PERMISSIONS } from "@/constants/credit-request";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { PAYMENT_SCHEDULE_PERMISSIONS, SALES_CONTRACT_PERMISSIONS } from "@/constants/permissions";

import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth/me-permissions";

/** In the order they are opened: running business first, the customer's own particulars last. */
export const CUSTOMER_TABS = [
  "orders",
  "contracts",
  "quotes",
  "requests",
  "money",
  "sales-history",
  "profile",
] as const;
export type CustomerTab = (typeof CUSTOMER_TABS)[number];

type Slot = (customerId: string) => ReactNode;
/** Lists of other modules, filtered by the customer: the page passes them in, since a feature does not import another. */
export interface CustomerSlots {
  orders?: Slot;
  contracts?: Slot;
  quoteRequests?: Slot;
  pricingRequests?: Slot;
  /** P8 (docs 15 §5.6): what is left of the customer's credits. */
  credits?: Slot;
  installments?: Slot;
  /** B3.2 */
  salesHistory?: Slot;
}

/** Every part of the page a permission decides, by the tab it is in. "Hồ sơ" is the customer itself: always there. */
const TAB_PARTS = {
  orders: ["orders"],
  contracts: ["contracts"],
  quotes: ["quotes"],
  requests: ["quoteRequests", "pricingRequests", "projects"],
  money: ["installments", "creditProfile", "credits", "paymentSchedule"],
  "sales-history": ["salesHistory"],
} as const;
type CustomerPart = (typeof TAB_PARTS)[keyof typeof TAB_PARTS][number];
export type CustomerParts = Readonly<Record<CustomerPart, boolean>>;

/**
 * What of the page this viewer gets: each list needs the right to read that very list. `mayAct` is BR-S12: the BE gives a
 * customer's projects and requests only to whoever may work with that customer, so for another salesperson's customer they
 * are left out instead of reading "none yet". UI-only: Backend phải re-check each call.
 */
export function customerParts({
  can,
  mayAct,
  slots,
}: {
  can: (code: PermissionCode) => boolean;
  mayAct: boolean;
  slots: CustomerSlots;
}): CustomerParts {
  return {
    orders: !!slots.orders && can(ORDER_PERMISSIONS.read),
    contracts: !!slots.contracts && can(SALES_CONTRACT_PERMISSIONS.read),
    quotes: can(QUOTE_PERMISSIONS.read),
    quoteRequests: mayAct && !!slots.quoteRequests && can(DESIGN_QUOTE_REQUEST_PERMISSIONS.read),
    pricingRequests: mayAct && !!slots.pricingRequests && can(PRICING_REQUEST_PERMISSIONS.read),
    projects: mayAct && can(DESIGN_QUOTE_REQUEST_PERMISSIONS.read),
    installments: !!slots.installments && can(PAYMENT_INSTALLMENT_PERMISSIONS.read),
    // Whoever may only ask for a limit still has the button on this card
    creditProfile: can(CREDIT_PROFILE_PERMISSIONS.read) || can(CREDIT_REQUEST_PERMISSIONS.create),
    credits: !!slots.credits && can(PAYMENT_REFUND_PERMISSIONS.read),
    paymentSchedule: can(PAYMENT_SCHEDULE_PERMISSIONS.read),
    salesHistory: !!slots.salesHistory && can(CUSTOMER_HISTORY_PERMISSIONS.read),
  };
}

/** The tabs that hold something for this viewer (backoffice-erp-ui B12). */
export function customerTabs(parts: CustomerParts): readonly CustomerTab[] {
  return CUSTOMER_TABS.filter(
    (tab) => tab === "profile" || TAB_PARTS[tab].some((part) => parts[part]),
  );
}

/** The thirteen tabs of before: an address kept from then opens the tab its content is in now. */
const FORMER_TABS: ReadonlyMap<string, CustomerTab> = new Map([
  ["projects", "requests"],
  ["quote-requests", "requests"],
  ["pricing-requests", "requests"],
  ["payment-schedule", "money"],
  ["credits", "money"],
  ["portal", "profile"],
  ["history", "profile"],
  ["owners", "profile"],
]);

/** The tab `?tab=` names; `null` when it names none. */
export function customerTabOf(param: string | null): CustomerTab | null {
  if (param === null) return null;
  return CUSTOMER_TABS.find((tab) => tab === param) ?? FORMER_TABS.get(param) ?? null;
}

/** Two of those tabs were histories, now closed rows of "Hồ sơ": the address opens the one it names. */
export const historyNamedBy = (param: string | null) =>
  param === "history" ? "status" : param === "owners" ? "owner" : null;

/** The sections other pages link to, and the tab each one is in. */
export const CUSTOMER_SECTION_TABS: ReadonlyMap<string, CustomerTab> = new Map([
  [CUSTOMER_SECTIONS.creditProfile, "money"],
  [CUSTOMER_SECTIONS.paymentSchedule, "money"],
  [CUSTOMER_SECTIONS.legalProfile, "profile"],
]);
