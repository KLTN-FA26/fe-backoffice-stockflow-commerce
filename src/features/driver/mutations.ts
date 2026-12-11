/**
 * Mutation hồ sơ tài xế + invalidation (api-conventions §2.3): mọi thay đổi làm mới gốc `fulfillment-drivers` (danh
 * sách, nhật ký, tài khoản có thể gắn). Lỗi hiện trong dialog đã map tiếng Việt nên không bật toast lỗi.
 */

import { TOAST_MESSAGES } from "@/constants";
import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { createDriver, setDriverStatus, transferDriver, updateDriver } from "./api";
import { isStaleDriverError } from "./errors";
import { driverKeys } from "./queries";

const T = TOAST_MESSAGES.driver;
const ROOTS = [driverKeys.all];
const base = { invalidate: ROOTS, showErrorToast: false } as const;

export const useCreateDriver = createMutation(createDriver, {
  ...base,
  successMessage: T.created,
});

export const useUpdateDriver = withStaleRefetch(
  createMutation(updateDriver, { ...base, successMessage: T.updated }),
  ROOTS,
  isStaleDriverError,
);

export const useSetDriverStatus = withStaleRefetch(
  createMutation(setDriverStatus, { ...base, successMessage: T.statusChanged }),
  ROOTS,
  isStaleDriverError,
);

export const useTransferDriver = withStaleRefetch(
  createMutation(transferDriver, { ...base, successMessage: T.transferred }),
  ROOTS,
  isStaleDriverError,
);
