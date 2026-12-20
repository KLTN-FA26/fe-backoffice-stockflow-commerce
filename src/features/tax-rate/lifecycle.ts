/**
 * Kỳ thuế suất: Đã qua → Đang áp dụng → Sắp tới theo ngày (BE tính `state` theo ngày làm việc giờ Việt Nam). Chỉ kỳ
 * SẮP TỚI sửa / xoá được — báo giá, hợp đồng, hoá đơn đã lập theo thuế suất của ngày giữ nguyên. Backend phải re-check
 * (`TAX_RATE_PERIOD_STARTED`).
 */

import type { TaxRatePeriodState } from "./types";

export type TaxRatePeriodAction = "edit" | "delete";

export const TAX_RATE_PERIOD_ACTIONS: Record<TaxRatePeriodState, readonly TaxRatePeriodAction[]> = {
  PAST: [],
  CURRENT: [],
  UPCOMING: ["edit", "delete"],
};

export function allowedActions(
  state: TaxRatePeriodState,
  can: { update: boolean; delete: boolean },
): TaxRatePeriodAction[] {
  return TAX_RATE_PERIOD_ACTIONS[state].filter((action) =>
    action === "edit" ? can.update : can.delete,
  );
}
