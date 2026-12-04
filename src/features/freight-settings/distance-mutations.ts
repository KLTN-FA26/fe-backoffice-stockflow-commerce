import { useMutation } from "@tanstack/react-query";

import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";

import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { estimateDistance, saveDistancePolicy, saveOrigin } from "./distance-api";
import { distanceKeys } from "./distance-queries";

const options = { invalidate: [distanceKeys.all], successMessage: L.saved, showErrorToast: false };
export const useSaveDistancePolicy = withStaleRefetch(
  createMutation(saveDistancePolicy, options),
  [distanceKeys.all],
  ["OPTIMISTIC_LOCK"],
);
// FREIGHT_ORIGIN_LOCKED: someone set the point first — refetch so the row turns view-only.
export const useSaveOrigin = withStaleRefetch(
  createMutation(saveOrigin, options),
  [distanceKeys.all],
  ["OPTIMISTIC_LOCK", "FREIGHT_ORIGIN_LOCKED"],
);
export const useDistanceEstimate = () => useMutation({ mutationFn: estimateDistance });
