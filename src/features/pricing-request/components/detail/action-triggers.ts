import { Ban, Calculator, GitBranch, Pencil, Route, Undo2 } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { PRICING_REQUEST_LABELS as L } from "@/constants/labels-pricing-request";

import type { LucideIcon } from "lucide-react";
import type { PricingRequestAction } from "../../types";

export type PricingDialog = "cancel" | "returnRouting" | "askRouteChange";

/** Actions that open another screen: the coordinator's routing, the accountant's costs (cost-sheet lane), the revision. */
export const LINK_ACTIONS: Partial<
  Record<PricingRequestAction, { icon: LucideIcon; label: string; href: (id: string) => string }>
> = {
  LOCK_ROUTE: { icon: Route, label: L.actions.lockRoute, href: ADMIN_ROUTES.pricingRoutes.detail },
  CORRECT_ROUTE: {
    icon: Route,
    label: L.actions.correctRoute,
    href: ADMIN_ROUTES.pricingRoutes.detail,
  },
  ENTER_COSTS: {
    icon: Calculator,
    label: L.actions.enterCosts,
    href: ADMIN_ROUTES.pricingRequests.costs,
  },
  RETURN_COSTING: {
    icon: Undo2,
    label: L.actions.returnCosting,
    href: ADMIN_ROUTES.pricingRequests.costs,
  },
  REVISE: { icon: Pencil, label: L.actions.revise, href: ADMIN_ROUTES.pricingRequests.revise },
};

/** Actions that open a dialog here. */
export const DIALOG_ACTIONS: Partial<
  Record<
    PricingRequestAction,
    { icon: LucideIcon; label: string; dialog: PricingDialog; danger?: boolean }
  >
> = {
  ASK_ROUTE_CHANGE: { icon: GitBranch, label: L.actions.askRouteChange, dialog: "askRouteChange" },
  RETURN_ROUTING: { icon: Undo2, label: L.actions.returnRouting, dialog: "returnRouting" },
  CANCEL: { icon: Ban, label: L.actions.cancel, dialog: "cancel", danger: true },
};
