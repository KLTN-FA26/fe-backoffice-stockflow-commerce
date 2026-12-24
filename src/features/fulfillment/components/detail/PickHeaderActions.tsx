"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";

import {
  FULFILLMENT_PACKAGE_PERMISSIONS,
  FULFILLMENT_PICK_PERMISSIONS,
  PICK_LINE_LABELS,
  PICK_STATUS,
  UI_LABELS,
  WORKSPACE_PATHS,
} from "@/constants";
import { useWorkspaceHref } from "@/lib/workspace";
import { canConfirmPickLines } from "@/features/fulfillment/pick-line-lifecycle";
import { linesComplete } from "@/features/fulfillment/pick-line-selectors";
import { usePickLines } from "@/features/fulfillment/queries";
import { BackToOrderButton } from "@/components/backoffice/BackToOrder";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";
import { SplitActions } from "@/components/shared/SplitActions";

import { PickSheetButton } from "../picking/PickSheetButton";
import { taskCode } from "../primitives";
import {
  ACTION_ICON,
  CONFIRM_COPY,
  DEFAULT_ACTION_ICON,
  isConfirmCode,
  isSecondaryCode,
  scopeActions,
} from "./action-config";
import { noActionText } from "./no-action-text";
import { SecondaryDialog } from "./SecondaryDialog";
import { useTaskActionMutations } from "./use-task-action-mutations";

import type {
  FulfillmentAction,
  FulfillmentActionCode,
  FulfillmentActor,
} from "@/features/fulfillment/lifecycle";
import type { FulfillmentTask } from "@/features/fulfillment/types";

const { fulfillment } = UI_LABELS;

/**
 * Hàng nút ở đầu trang của nhiệm vụ lấy hàng: phiếu in (nút viền) và việc của nhiệm vụ — một nút nền đậm, đúng việc kế tiếp
 * (bắt đầu, hoàn tất, chuyển khu…). Lấy xong thì việc kế tiếp là trạm kiểm thùng, kèm "Về đơn SO-…" (WEB-BACK-0303: người dùng
 * tự quay lại đơn, không tự chuyển trang). Không có việc nào cho người xem → một câu ngắn dưới hàng nút.
 */
export function PickHeaderActions({
  task,
  actor,
  orderNumber,
}: {
  task: FulfillmentTask;
  actor: FulfillmentActor;
  orderNumber: string | undefined;
}) {
  const href = useWorkspaceHref();
  const lines = usePickLines(task.taskId, actor.can(FULFILLMENT_PICK_PERMISSIONS.read));
  // Chưa tải xong dòng thì chưa cho hoàn tất (BE requireAllPicked)
  const complete = !!lines.data && linesComplete(lines.data, task);
  const actions = scopeActions(task, actor, "picking", complete);
  const working = actions.some((action) => !isSecondaryCode(action.code));
  const picked = task.pickStatus === PICK_STATUS.PICKED;
  const station = picked && actor.can(FULFILLMENT_PACKAGE_PERMISSIONS.viewPage);
  // Người được gán đang lấy thì việc nằm ở bảng thùng; lấy xong thì trạng thái cạnh mã là đủ
  const silent = actions.length > 0 || picked || canConfirmPickLines(task, actor);

  return (
    <div className="flex flex-col gap-1.5 lg:items-end">
      <div className="flex flex-wrap items-start gap-2 lg:justify-end">
        {picked && (
          <BackToOrderButton
            orderId={task.orderId}
            orderNumber={orderNumber}
            quiet={station || working}
          />
        )}
        <PickSheetButton taskId={task.taskId} />
        {station && (
          <ObjectActions
            quiet={working}
            menuLabel={PICK_LINE_LABELS.taskMenu}
            hasMenu={false}
            primary={
              <ActionTrigger
                icon={ArrowRight}
                label={fulfillment.action.openPacking}
                href={href(WORKSPACE_PATHS.packingTask(task.taskId))}
              />
            }
          />
        )}
        <TaskActions task={task} actions={actions} />
      </div>
      {!silent && (
        <p className="text-ink-tertiary max-w-sm text-xs lg:text-right">
          {noActionText(task, actor)}
        </p>
      )}
    </div>
  );
}

/**
 * Việc của nhiệm vụ theo `scopeActions`: việc đổi trạng thái là nút nền đậm (qua hộp xác nhận; đang chạy thì khoá nút), gán
 * lại / đổi đích nằm trong "▾". Còn thùng chờ lấy bổ sung thì đó là việc kế tiếp, chuyển khu xuất là nút viền.
 */
function TaskActions({
  task,
  actions,
}: {
  task: FulfillmentTask;
  actions: readonly FulfillmentAction[];
}) {
  const mutations = useTaskActionMutations();
  const [dialog, setDialog] = useState<FulfillmentActionCode | null>(null);
  const pending = Object.values(mutations).some((mutation) => mutation.isPending);
  const confirming = isConfirmCode(dialog) ? dialog : null;
  // Lỗi dữ liệu cũ đã được mutation tự tải lại (withStaleRefetch) — ở đây chỉ đóng dialog
  const callbacks = { onSuccess: () => setDialog(null), onError: () => setDialog(null) };

  const main = actions.filter((action) => !isSecondaryCode(action.code));
  const secondary = actions.filter((action) => isSecondaryCode(action.code));
  const lead = main.find((action) => action.code === "topUp") ?? main[0] ?? secondary[0];
  const menu = secondary.filter((action) => action !== lead);

  const trigger = (action: FulfillmentAction) => (
    <ActionTrigger
      key={action.code}
      icon={ACTION_ICON[action.code] ?? DEFAULT_ACTION_ICON}
      label={action.label}
      disabled={pending}
      onClick={() =>
        action.code === "startPicking"
          ? mutations.startPicking.mutate(task.taskId, callbacks)
          : setDialog(action.code)
      }
    />
  );

  return (
    <>
      {main
        .filter((action) => action !== lead)
        .map((action) => (
          <ObjectActions
            key={action.code}
            quiet
            menuLabel={PICK_LINE_LABELS.taskMenu}
            hasMenu={false}
            primary={trigger(action)}
          />
        ))}
      {lead && (
        <SplitActions
          // Chỉ gán lại / đổi đích của nhiệm vụ đã có người làm: không phải việc kế tiếp → nút viền
          quiet={main.length === 0 && !!task.assignedUserId}
          menuLabel={PICK_LINE_LABELS.taskMenu}
          hasMenu={menu.length > 0}
          primary={trigger(lead)}
        >
          {menu.map(trigger)}
        </SplitActions>
      )}
      {confirming && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDialog(null)}
          title={fulfillment.action[confirming]}
          description={CONFIRM_COPY[confirming](taskCode(task.taskId, task.taskNumber))}
          confirmLabel={fulfillment.action[confirming]}
          variant="default"
          loading={mutations[confirming].isPending}
          closeOnConfirm={false}
          onConfirm={() => mutations[confirming].mutate(task.taskId, callbacks)}
        />
      )}
      <SecondaryDialog code={dialog} task={task} onClose={() => setDialog(null)} />
    </>
  );
}
