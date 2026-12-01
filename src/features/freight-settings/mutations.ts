/**
 * Tham số vận chuyển — mutations + invalidation. Sửa ngân sách → tham số và nhật ký của nó; đổi công tắc ghép đơn → cả root
 * `consolidationSetting` (màn lập kế hoạch xếp xe đọc chung). Báo giá / chuyến xe đã chụp giá trị cũ không đổi (VC-14) nên
 * không invalidate báo giá hay chuyến. Lỗi hiện trong hộp thoại; OPTIMISTIC_LOCK → tải lại.
 */

import { FREIGHT_TOAST_MESSAGES as T } from "@/constants/labels-freight";

import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { updateBudgetSetting, updateConsolidationSetting } from "./api";
import { consolidationSettingKeys, freightSettingKeys } from "./queries";

import type {
  BudgetSetting,
  BudgetSettingBody,
  ConsolidationSetting,
  ConsolidationSettingBody,
} from "./types";

const STALE_CODES = ["OPTIMISTIC_LOCK"] as const;

export const useUpdateBudgetSetting = withStaleRefetch(
  createMutation<BudgetSettingBody, BudgetSetting>(updateBudgetSetting, {
    invalidate: [freightSettingKeys.all],
    successMessage: T.budgetSaved,
    showErrorToast: false,
  }),
  [freightSettingKeys.all],
  STALE_CODES,
);

export const useUpdateConsolidationSetting = withStaleRefetch(
  createMutation<ConsolidationSettingBody, ConsolidationSetting>(updateConsolidationSetting, {
    invalidate: [consolidationSettingKeys.all],
    successMessage: T.switchSaved,
    showErrorToast: false,
  }),
  [consolidationSettingKeys.all],
  STALE_CODES,
);
