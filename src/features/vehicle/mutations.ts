/**
 * Mutation danh mục xe + invalidation (api-conventions §2.3). Đổi xe làm đổi số xe sẵn có của loại xe (XR-1, BR-12),
 * nên làm mới cả gốc `fulfillment-vehicle-types` (feature `vehicle-type`, không import chéo — qua `SHARED_QUERY_ROOTS`).
 * Lỗi hiện trong dialog đã map tiếng Việt nên không bật toast lỗi.
 */

import { SHARED_QUERY_ROOTS, TOAST_MESSAGES } from "@/constants";
import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { createVehicle, setVehicleStatus, transferVehicle, updateVehicle } from "./api";
import { isStaleVehicleError } from "./errors";
import { vehicleKeys } from "./queries";

const T = TOAST_MESSAGES.vehicle;
const ROOTS = [vehicleKeys.all, [SHARED_QUERY_ROOTS.vehicleTypes]];
const base = { invalidate: ROOTS, showErrorToast: false } as const;

export const useCreateVehicle = createMutation(createVehicle, {
  ...base,
  successMessage: T.created,
});

export const useUpdateVehicle = withStaleRefetch(
  createMutation(updateVehicle, { ...base, successMessage: T.updated }),
  ROOTS,
  isStaleVehicleError,
);

export const useSetVehicleStatus = withStaleRefetch(
  createMutation(setVehicleStatus, { ...base, successMessage: T.statusChanged }),
  ROOTS,
  isStaleVehicleError,
);

export const useTransferVehicle = withStaleRefetch(
  createMutation(transferVehicle, { ...base, successMessage: T.transferred }),
  ROOTS,
  isStaleVehicleError,
);
