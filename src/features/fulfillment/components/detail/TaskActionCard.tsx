"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import {
  FULFILLMENT_PACKAGE_PERMISSIONS,
  FULFILLMENT_PICK_PERMISSIONS,
  PICK_STATUS,
  UI_LABELS,
  WORKSPACE_PATHS,
} from "@/constants";
import { useWorkspaceHref } from "@/lib/workspace";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { BackToOrderButton } from "@/components/backoffice/BackToOrder";
import { StatusDot } from "@/components/shared/StatusDot";
import { Button } from "@/components/ui/button";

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

import type { FulfillmentActionCode, FulfillmentActor } from "@/features/fulfillment/lifecycle";
import type { FulfillmentTask } from "@/features/fulfillment/types";
import type { FulfillmentScope } from "../primitives";

const { fulfillment } = UI_LABELS;

const BUTTON = "h-(--action-h) w-full rounded-(--action-radius)";
const BACK_TO_ORDER = "bg-brand text-ink-inverse hover:bg-brand-hover hover:text-ink-inverse";

/**
 * Card thao tác cột phải: trạng thái pick + pack và các nút theo `scopeActions`. "Hoàn tất lấy hàng" cần đủ
 * dòng (`linesComplete`, màn đóng gói không truyền); thiếu thì hiện `incompleteReason`.
 * Thao tác đổi trạng thái qua ConfirmDialog; đang chạy → khoá nút, chặn bấm hai lần.
 */
export function TaskActionCard({
  task,
  scope,
  actor,
  linesComplete = true,
  incompleteReason,
}: {
  task: FulfillmentTask;
  scope: FulfillmentScope;
  actor: FulfillmentActor;
  linesComplete?: boolean;
  incompleteReason?: string;
}) {
  const mutations = useTaskActionMutations();
  const href = useWorkspaceHref();
  const [dialog, setDialog] = useState<FulfillmentActionCode | null>(null);
  const actions = scopeActions(task, actor, scope, linesComplete);
  const pending = Object.values(mutations).some((mutation) => mutation.isPending);
  const confirming = isConfirmCode(dialog) ? dialog : null;
  // Lỗi dữ liệu cũ đã được mutation tự tải lại (withStaleRefetch) — ở đây chỉ đóng dialog
  const callbacks = { onSuccess: () => setDialog(null), onError: () => setDialog(null) };
  const other =
    scope === "picking"
      ? {
          show:
            task.pickStatus === PICK_STATUS.PICKED &&
            actor.can(FULFILLMENT_PACKAGE_PERMISSIONS.viewPage),
          href: href(WORKSPACE_PATHS.packingTask(task.taskId)),
          label: fulfillment.action.openPacking,
        }
      : {
          show: actor.can(FULFILLMENT_PICK_PERMISSIONS.viewPage),
          href: href(WORKSPACE_PATHS.pickingTask(task.taskId)),
          label: fulfillment.action.openPicking,
        };

  return (
    <section className="border-border-default bg-bg-surface rounded-[var(--card-radius)] border p-[var(--card-pad)] shadow-(--card-shadow)">
      <dl className="mb-4 space-y-2 text-[0.8125rem]">
        <div className="flex items-center justify-between">
          <dt className="text-ink-secondary">{fulfillment.field.pick}</dt>
          <dd>
            <StatusDot domain="pick" status={task.pickStatus} />
          </dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-ink-secondary">{fulfillment.field.pack}</dt>
          <dd>
            <StatusDot domain="pack" status={task.packStatus} />
          </dd>
        </div>
      </dl>
      <div className="space-y-2">
        {actions.map((action) => {
          const Icon = ACTION_ICON[action.code] ?? DEFAULT_ACTION_ICON;
          return (
            <Button
              key={action.code}
              type="button"
              // Thao tác đổi trạng thái là nút chính (nền brand); gán lại / đổi đích là nút phụ
              variant={isSecondaryCode(action.code) ? "outline" : "default"}
              size="sm"
              disabled={pending}
              onClick={() =>
                action.code === "startPicking"
                  ? mutations.startPicking.mutate(task.taskId, callbacks)
                  : setDialog(action.code)
              }
              className={BUTTON}
            >
              <Icon className="size-3.5" /> {action.label}
            </Button>
          );
        })}
        {actions.length === 0 && (
          <p className="text-ink-tertiary text-center text-xs">
            {noActionText(task, actor, scope, incompleteReason)}
          </p>
        )}
        {/* Đã lấy xong (trạng thái hoàn tất) → nút chính về đơn để làm bước kế tiếp (WEB-BACK-0303) */}
        {scope === "picking" && task.pickStatus === PICK_STATUS.PICKED && (
          <BackToOrderButton
            orderId={task.orderId}
            orderNumber={task.orderNumber}
            className={`${BUTTON} ${BACK_TO_ORDER}`}
          />
        )}
        {other.show && (
          <Button variant="ghost" size="sm" asChild className="text-accent w-full">
            <Link href={other.href}>
              {other.label} <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        )}
      </div>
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
    </section>
  );
}
