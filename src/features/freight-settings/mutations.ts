/**
 * Tham số vận chuyển — mutation + invalidation. Đổi công tắc ghép đơn → cả root `consolidationSetting` (màn lập kế hoạch
 * xếp xe đọc chung). Lỗi hiện trong hộp thoại; OPTIMISTIC_LOCK → tải lại.
 */

import { FREIGHT_TOAST_MESSAGES as T } from "@/constants/labels-freight";

import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { updateConsolidationSetting } from "./api";
import { consolidationSettingKeys } from "./queries";

import type { ConsolidationSetting, ConsolidationSettingBody } from "./types";

const STALE_CODES = ["OPTIMISTIC_LOCK"] as const;

export const useUpdateConsolidationSetting = withStaleRefetch(
  createMutation<ConsolidationSettingBody, ConsolidationSetting>(updateConsolidationSetting, {
    invalidate: [consolidationSettingKeys.all],
    successMessage: T.switchSaved,
    showErrorToast: false,
  }),
  [consolidationSettingKeys.all],
  STALE_CODES,
);
