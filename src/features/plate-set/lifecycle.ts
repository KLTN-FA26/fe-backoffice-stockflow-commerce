/**
 * Thao tác nào một bộ khuôn cho phép — đọc đúng điều kiện BE (`PlateSet`, `PlateSetService`), để màn hình chỉ hiện
 * nút BE sẽ nhận. Thuần, không React; quyền do màn hình kiểm (`PlateSetRights`).
 *
 * Điều BE biết mà màn hình không thấy (đã làm lại rồi, không còn mã hàng đang bán, nhà in đã giữ bộ khác của mã đó) vẫn
 * có thể bị từ chối: hộp thoại hiện câu theo `details.reason`.
 */

import type { PlateSetDisplayStatus } from "@/constants/plate-set";
import type { PlateSetCause } from "@/constants/quote-costing";
import type { PlateSet, PlateSetAction } from "./types";

type RemakeCause = Extract<PlateSetCause, "REMAKE_EXPIRED" | "REMAKE_WORN" | "REMAKE_WORKSHOP">;
type FullSetCause = Extract<PlateSetCause, "REMAKE_WORN" | "REMAKE_WORKSHOP">;

/** Hết hạn là IN_USE đã quá ngày giữ (BE `expired`); bộ đã ngưng thì hiện Ngưng dùng. */
export function displayStatusOf(set: Pick<PlateSet, "status" | "expired">): PlateSetDisplayStatus {
  if (set.status === "IN_USE" && set.expired) return "EXPIRED";
  return set.status;
}

/** Khuôn làm mỗi lần in: không giữ, không gia hạn, không chuyển, không làm lại. */
export const isPerRun = (set: Pick<PlateSet, "plateReuse">): boolean =>
  set.plateReuse === "PER_RUN";

/** Gia hạn (`PlateSet.extended`): bộ dùng lại đang dùng, hết hạn hay chưa. */
export const canExtend = (set: PlateSet): boolean => set.status === "IN_USE" && !isPerRun(set);

/**
 * Lý do làm lại BE nhận (`PlateSetService.remake`): hết hạn → REMAKE_EXPIRED; ngưng vì mòn → REMAKE_WORN; nhà in làm
 * hỏng / mất → REMAKE_WORKSHOP; lý do khác → điều phối chọn ai trả.
 */
export function remakeCausesOf(set: PlateSet): RemakeCause[] {
  if (isPerRun(set)) return [];
  if (set.status === "IN_USE" && set.expired) return ["REMAKE_EXPIRED"];
  if (set.status !== "RETIRED") return [];
  switch (set.retired?.kind) {
    case "WORN":
      return ["REMAKE_WORN"];
    case "DAMAGED_OR_LOST_BY_WORKSHOP":
      return ["REMAKE_WORKSHOP"];
    case "OTHER":
      return ["REMAKE_WORN", "REMAKE_WORKSHOP"];
    default:
      return [];
  }
}

/** Làm đủ bộ (`PlateSetService.fullSet`): BE nêu sẵn người trả được phép (`base.fullSetCauses`). */
export function fullSetCausesOf(set: PlateSet): FullSetCause[] {
  return (set.base?.fullSetCauses ?? []).filter(
    (cause): cause is FullSetCause => cause === "REMAKE_WORN" || cause === "REMAKE_WORKSHOP",
  );
}

/** Chuyển nơi giữ (`PlateSet.transferredTo`): bộ dùng lại đang dùng. */
export const canTransfer = (set: PlateSet): boolean => set.status === "IN_USE" && !isPerRun(set);

/** Ngưng dùng (`PlateSet.retired`): bộ chưa ngưng. */
export const canRetire = (set: PlateSet): boolean => set.status !== "RETIRED";

/**
 * Sửa chi phí (`PlateSet.costCorrected`): khi chưa làm, khi làm mỗi lần in, hoặc bộ nhập bù đang dùng chưa có chi phí.
 */
export const canCorrectCost = (set: PlateSet): boolean =>
  set.status === "NOT_MADE" || (set.status === "IN_USE" && (isPerRun(set) || set.cost == null));

/** Hai việc của hai người: khuôn là của điều phối, tiền là của Sale Manager. */
export interface PlateSetRights {
  /** `production-plate-sets:UPDATE`. */
  update: boolean;
  /** `sales-plate-prices:UPDATE`: sửa chi phí của một bộ. */
  price: boolean;
}

/** Thao tác hiện ở trang chi tiết, theo thứ tự trong menu; rỗng khi không có quyền sửa. */
export function plateSetActionsOf(set: PlateSet, can: PlateSetRights): PlateSetAction[] {
  const actions: PlateSetAction[] = [];
  if (can.update && canExtend(set)) actions.push("extend");
  if (can.update && remakeCausesOf(set).length > 0) actions.push("remake");
  if (can.update && fullSetCausesOf(set).length > 0) actions.push("fullSet");
  if (can.update && canTransfer(set)) actions.push("transfer");
  if (can.price && canCorrectCost(set)) actions.push("cost");
  if (can.update && canRetire(set)) actions.push("retire");
  return actions;
}
