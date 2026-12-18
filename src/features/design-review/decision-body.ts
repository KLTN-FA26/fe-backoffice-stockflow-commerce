/**
 * Thân `POST /designs/{id}/reviews` (BE `DesignReviewController.DecisionRequest`, FE-02 §B8). Trường của quyết định này
 * bị BE bỏ qua ở quyết định kia — chỉ gửi đúng phần của nó:
 *  - duyệt: SKU riêng (bắt buộc, 12 §4.5), số màu / số bản / lý do vượt Điều phối xác nhận (trống = BE lấy số máy đếm),
 *    lựa chọn khuôn `plateChoice` (bắt buộc, KE-HOACH 3.11.4);
 *  - trả lại: ghi chú (bắt buộc), lỗi theo mặt in, cặp cách in đề xuất (cả hai hoặc không).
 */

import type { DecideDesignInput } from "./api";

export function decisionBody(input: DecideDesignInput): Record<string, unknown> {
  const { version, approved, notes } = input;
  const base = { version, approved, ...(notes ? { notes } : {}) };
  if (input.approved)
    return {
      ...base,
      ...(input.customerSku ? { customerSku: input.customerSku } : {}),
      ...(input.colourCount != null ? { colourCount: input.colourCount } : {}),
      ...(input.plateCount != null ? { plateCount: input.plateCount } : {}),
      ...(input.overLimitReason ? { overLimitReason: input.overLimitReason } : {}),
      ...(input.plateChoice ? { plateChoice: input.plateChoice } : {}),
    };
  return {
    ...base,
    ...(input.issues?.length ? { issues: input.issues } : {}),
    ...(input.suggestedPrintMethodCode && input.suggestedPrintLayout
      ? {
          suggestedPrintMethodCode: input.suggestedPrintMethodCode,
          suggestedPrintLayout: input.suggestedPrintLayout,
        }
      : {}),
  };
}
