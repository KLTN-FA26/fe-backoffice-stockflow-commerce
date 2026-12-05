/**
 * Shipping — thời điểm bên vận chuyển báo mốc hành trình (docs 09 §4.5, BR-36; BE `TrackingMilestones.requireRecordable`): ô ngày giờ
 * (`DateTimePicker`, `yyyy-MM-ddTHH:mm`, giờ Việt Nam) không trước phút xe rời kho, không ở tương lai. BE kiểm lại (400
 * VALIDATION_FAILED, ô `reportedAt`). Pure — không gọi mạng.
 */

import { SHIPPING_MILESTONE_TIME_MESSAGES as M } from "@/constants";

import { toLocalDateTime } from "@/lib/format";

import { localInstant } from "./local-time";

/**
 * Lỗi của thời điểm nhập vào, hoặc `null` nếu dùng được. Rỗng / sai dạng = chưa nhập đủ. "Trước lúc xe rời kho" so theo
 * PHÚT (người dùng nhập tới phút: đúng phút xe rời kho vẫn được, như BE).
 */
export function milestoneTimeProblem(
  local: string,
  limits: { dispatchedAt?: string | null; now?: Date },
): string | null {
  const at = localInstant(local);
  if (!at) return M.invalid;
  if (new Date(at).getTime() > (limits.now ?? new Date()).getTime()) return M.future;
  // Cùng dạng `yyyy-MM-ddTHH:mm` nên so chuỗi là so thời điểm
  if (limits.dispatchedAt && local < toLocalDateTime(limits.dispatchedAt)) return M.beforeDeparture;
  return null;
}
