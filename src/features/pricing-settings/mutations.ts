import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";

import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { createPlateFee, deletePlateFee, saveThreshold, updatePlateFee } from "./api";
import { pricingKeys } from "./queries";

const options = { invalidate: [pricingKeys.all], successMessage: L.saved, showErrorToast: false };
export const useSaveThreshold = withStaleRefetch(
  createMutation(saveThreshold, options),
  [pricingKeys.all],
  ["OPTIMISTIC_LOCK"],
);
export const useCreatePlateFee = createMutation(createPlateFee, options);
export const useUpdatePlateFee = withStaleRefetch(
  createMutation(updatePlateFee, options),
  [pricingKeys.all],
  ["OPTIMISTIC_LOCK"],
);
export const useDeletePlateFee = withStaleRefetch(
  createMutation(deletePlateFee, options),
  [pricingKeys.all],
  ["OPTIMISTIC_LOCK"],
);
