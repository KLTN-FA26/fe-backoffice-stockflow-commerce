import { MARGIN_POLICY_LABELS as L } from "@/constants/labels-margin-policy";

import { createMutation } from "@/lib/api/query-factory";
import { QUERY_ROOTS } from "@/lib/api/query-roots";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { previewMarginImpact, removeTypePair, saveMarginDefaults, saveTypePair } from "./api";
import { marginPolicyKeys } from "./queries";

/**
 * A saved change applies at once to every DRAFT quote not sent for review (MarginPolicyService), so the quotes'
 * price checks are stale too, and it moves the band every cost sheet's breaks show (`CostSheetService.SheetView.band`
 * reads the policy). A stale version (OPTIMISTIC_LOCK) or a pair someone removed meanwhile
 * (PRINT_PRODUCT_TYPE_NOT_FOUND on removal) reloads the policy.
 */
const invalidate = [marginPolicyKeys.all, QUERY_ROOTS.quotes, QUERY_ROOTS.costSheets];
const stale = [marginPolicyKeys.all];
const staleCodes = ["OPTIMISTIC_LOCK", "PRINT_PRODUCT_TYPE_NOT_FOUND"];

export const useSaveMarginDefaults = withStaleRefetch(
  createMutation(saveMarginDefaults, {
    invalidate,
    successMessage: L.saved,
    showErrorToast: false,
  }),
  stale,
  staleCodes,
);
export const useSaveTypePair = withStaleRefetch(
  createMutation(saveTypePair, { invalidate, successMessage: L.saved, showErrorToast: false }),
  stale,
  staleCodes,
);
export const useRemoveTypePair = withStaleRefetch(
  createMutation(removeTypePair, { invalidate, successMessage: L.removed, showErrorToast: false }),
  stale,
  staleCodes,
);
/** A read on the BE (POST because it carries the unsaved values): nothing to invalidate. */
export const usePreviewMarginImpact = createMutation(previewMarginImpact, {
  showErrorToast: false,
});
