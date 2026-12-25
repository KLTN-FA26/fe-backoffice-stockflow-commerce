import { PICK_STATUS, UI_LABELS } from "@/constants";
import { STATUS_LABEL_VI } from "@/lib/domain/status-map";
import { isBlockedAsNonAssignee, isTaskCancelled } from "@/features/fulfillment/lifecycle";

import type { FulfillmentActionCode, FulfillmentActor } from "@/features/fulfillment/lifecycle";
import type { FulfillmentTask } from "@/features/fulfillment/types";

const { noActions } = UI_LABELS.fulfillment;

const ASSIGNEE_ONLY: readonly FulfillmentActionCode[] = ["startPicking", "completePicking"];

/** Câu thay cho nút khi nhiệm vụ lấy hàng không có việc nào cho người đang xem. */
export function noActionText(task: FulfillmentTask, actor: FulfillmentActor): string {
  if (isTaskCancelled(task)) return `${STATUS_LABEL_VI.Cancelled} — không còn thao tác.`;
  // Staged: người không có quyền chuyển (không phải quản lý kho) chỉ chờ — thùng giữ riêng cho đơn (docs 07 BR-11)
  if (task.pickStatus === PICK_STATUS.STAGED) return noActions.waitingDispatch;
  return isBlockedAsNonAssignee(task, actor, ASSIGNEE_ONLY)
    ? noActions.notAssignee
    : noActions.viewOnly;
}
