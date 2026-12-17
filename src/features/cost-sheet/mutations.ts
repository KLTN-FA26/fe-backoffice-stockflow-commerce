/**
 * Cost sheets and cost requests — mutations + invalidation (api-conventions §2.3). A saved sheet may fulfil the SKU's
 * request (BR-Q21, same transaction) and changes the floor every draft quote reads, so it refreshes the sheets, the
 * queue, the quotes (their price check sits under the quotes root), the work home's counts and the assistant's work
 * queue (a request fulfilled or cancelled leaves them), and the margin policy (an override is written to its history,
 * `MarginPolicyService.putOverride`). Stale answers (OPTIMISTIC_LOCK, a sheet replaced, a request no longer open) reload first; the
 * screen shows the BE's message in its dialog (`showErrorToast: false`).
 */

import { ASSISTANT_QUERY_ROOT } from "@/constants/assistant";
import { DASHBOARD_QUERY_KEYS } from "@/constants/dashboard";
import { ASK_COST_LABELS as A, COST_REQUEST_LABELS as R } from "@/constants/labels-cost-request";
import {
  COST_SHEET_DETAIL_LABELS as D,
  COST_SHEET_FORM_LABELS as F,
  MARGIN_OVERRIDE_LABELS as M,
} from "@/constants/labels-cost-sheet";
import { createMutation } from "@/lib/api/query-factory";
import { QUERY_ROOTS } from "@/lib/api/query-roots";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { deleteMarginOverride, enterCostSheet, extendCostSheet, putMarginOverride } from "./api";
import { costRequestKeys, costSheetKeys } from "./queries";
import { askCost, cancelCostRequest } from "./request-api";

/** COST_SHEET_NOT_FOUND on a write: the sheet's own band (or the sheet) is gone since the screen read it - reload. */
const STALE_CODES = [
  "COST_SHEET_SUPERSEDED",
  "COST_REQUEST_NOT_OPEN",
  "COST_SHEET_NOT_FOUND",
] as const;
const COST_ROOTS = [
  costSheetKeys.all,
  costRequestKeys.all,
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
    [costSheetKeys.all, costRequestKeys.all],
    STALE_CODES,
  );
}

export const useEnterCostSheet = costMutation(enterCostSheet, F.saved);
export const useExtendCostSheet = costMutation(extendCostSheet, D.extended);
export const usePutMarginOverride = costMutation(putMarginOverride, M.saved);
export const useDeleteMarginOverride = costMutation(deleteMarginOverride, M.removed);
export const useAskCost = costMutation(askCost, A.asked);
export const useCancelCostRequest = costMutation(cancelCostRequest, R.cancelled);
