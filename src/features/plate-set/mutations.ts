/**
 * Thao tác bộ khuôn + invalidation: mọi ghi làm mới `production-plate-sets` (danh sách, chi tiết, cài đặt) và Đơn sản
 * xuất (dòng đơn hiện khuôn và nơi giữ). Lỗi hiện trong hộp thoại → tắt toast lỗi; dữ liệu cũ → tải lại.
 */

import { SHARED_QUERY_ROOTS } from "@/constants";
import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import {
  correctPlateSetCost,
  extendPlateSet,
  fullSetPlateSet,
  remakePlateSet,
  retirePlateSet,
  transferPlateSet,
  updatePlateSetting,
} from "./api";
import { isStalePlateSetError } from "./errors";
import { plateSetKeys } from "./queries";

import type { PlateSet } from "./types";

const T = PLATE_SET_LABELS.toast;
const ROOTS = [plateSetKeys.all, [SHARED_QUERY_ROOTS.productionOrders]];

const action = <I>(fn: (input: I) => Promise<PlateSet>, successMessage: string) =>
  withStaleRefetch(
    createMutation(fn, { invalidate: ROOTS, successMessage, showErrorToast: false }),
    ROOTS,
    isStalePlateSetError,
  );

export const useExtendPlateSet = action(extendPlateSet, T.extended);
export const useRemakePlateSet = action(remakePlateSet, T.remade);
export const useFullSetPlateSet = action(fullSetPlateSet, T.fullSet);
export const useRetirePlateSet = action(retirePlateSet, T.retired);
export const useTransferPlateSet = action(transferPlateSet, T.transferred);
export const useCorrectPlateSetCost = action(correctPlateSetCost, T.costCorrected);

export const useUpdatePlateSetting = withStaleRefetch(
  createMutation(updatePlateSetting, {
    invalidate: [plateSetKeys.setting()],
    successMessage: T.settingSaved,
    showErrorToast: false,
  }),
  [plateSetKeys.setting()],
  isStalePlateSetError,
);
