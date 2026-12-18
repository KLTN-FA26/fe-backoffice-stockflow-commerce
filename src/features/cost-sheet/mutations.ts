/**
 * Cost sheets and the costing of a pricing request — mutations + invalidation (api-conventions §2.3). A cost entered or
 * a sheet extended changes the floor every draft quote reads, so it refreshes the sheets, the costing screen, the
 * pricing requests (the request turns COSTED), the quotes (their price check sits under the quotes root), the work
 * home's counts and the assistant's work queue, and the margin policy (an override is written to its history,
 * `MarginPolicyService.putOverride`). Stale answers (OPTIMISTIC_LOCK, a sheet replaced, a request no longer waiting for
 * a cost) reload first; the screen shows the BE's message in its form or dialog (`showErrorToast: false`).
 */

import { ASSISTANT_QUERY_ROOT } from "@/constants/assistant";
import { DASHBOARD_QUERY_KEYS } from "@/constants/dashboard";
import { COSTING_LABELS as C } from "@/constants/labels-cost-pricing";
import {
  COST_SHEET_DETAIL_LABELS as D,
  MARGIN_OVERRIDE_LABELS as M,
} from "@/constants/labels-cost-sheet";
import { createMutation } from "@/lib/api/query-factory";
import { QUERY_ROOTS } from "@/lib/api/query-roots";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { deleteMarginOverride, extendCostSheet, putMarginOverride } from "./api";
import { enterPricingCosts, returnCosting } from "./pricing-api";
import { costingKeys, costSheetKeys, PRICING_REQUESTS_ROOT } from "./queries";

/** COST_SHEET_NOT_FOUND on a write: the sheet's own band (or the sheet) is gone since the screen read it - reload. */
const STALE_CODES = [
  "COST_SHEET_SUPERSEDED",
  "COST_SHEET_NOT_FOUND",
  "PRICING_REQUEST_STATE_INVALID",
] as const;
const COST_ROOTS = [
  costSheetKeys.all,
  costingKeys.all,
  PRICING_REQUESTS_ROOT,
  QUERY_ROOTS.quotes,
  QUERY_ROOTS.marginPolicy,
  [DASHBOARD_QUERY_KEYS.count],
  [ASSISTANT_QUERY_ROOT],
] as const;

function costMutation<TInput, TResult>(
  fn: (input: TInput) => Promise<TResult>,
  successMessage: string,
) {
  return withStaleRefetch(
    createMutation<TInput, TResult>(fn, {
      invalidate: COST_ROOTS,
      successMessage,
      showErrorToast: false,
    }),
    [costSheetKeys.all, costingKeys.all],
    STALE_CODES,
  );
}

export const useExtendCostSheet = costMutation(extendCostSheet, D.extended);
export const usePutMarginOverride = costMutation(putMarginOverride, M.saved);
export const useDeleteMarginOverride = costMutation(deleteMarginOverride, M.removed);
export const useEnterPricingCosts = costMutation(enterPricingCosts, C.entry.saved);
export const useReturnCosting = costMutation(returnCosting, C.entry.returned);
