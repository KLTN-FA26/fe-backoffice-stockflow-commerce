"use client";

import Link from "next/link";

import {
  ADMIN_ROUTES,
  ORDER_PERMISSIONS,
  PICK_DESTINATION,
  PICK_STATUS,
  REDELIVERY_TASK_LABELS,
  UI_LABELS,
} from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { statusLabelVi } from "@/lib/status-map";
import {
  LifecycleSteps,
  ObjectHeader,
  ProfileFact,
  ProfileFrame,
} from "@/components/shared/ObjectPage";
import { StatusDot } from "@/components/shared/StatusDot";

import { MONO, assigneeLabel, orderLabel, taskCode } from "../primitives";
import { RedeliveryTaskBadge } from "../RedeliveryTaskBadge";

import type { ReactNode } from "react";
import type { FulfillmentActor } from "@/features/fulfillment/lifecycle";
import type { FulfillmentTask } from "@/features/fulfillment/types";

const { fulfillment } = UI_LABELS;
const FIELD = fulfillment.field;
const DESTINATION = fulfillment.destination;
const dt = (iso: string | null | undefined) => (iso ? formatDateTime(iso) : "—");

/** Vòng đời pick (docs 07 §5): Chờ xử lý → Đang lấy → (Tập kết, khi đích là khu chờ xuất) → Đã lấy; huỷ là nhánh riêng. */
function lifecycleOf(task: FulfillmentTask) {
  const S = PICK_STATUS;
  const label = (status: string) => statusLabelVi(status, "pick") ?? status;
  const flow: string[] =
    task.destination === PICK_DESTINATION.STAGING
      ? [S.PENDING, S.PICKING, S.STAGED, S.PICKED]
      : [S.PENDING, S.PICKING, S.PICKED];
  // Mốc thời gian nằm ngay ở bước của nó — lưới thông số không lặp lại các ô ngày
  const time = (iso: string | null | undefined) => (iso ? formatDateTime(iso) : undefined);
  const at: Record<string, string | undefined> = {
    [S.PENDING]: time(task.assignedAt),
    [S.PICKING]: time(task.startedAt),
    [S.STAGED]: time(task.stagedAt),
    [S.PICKED]: time(task.pickedAt),
  };
  if (task.pickStatus === S.CANCELLED)
    return { steps: [label(S.PENDING), label(S.CANCELLED)], notes: [at[S.PENDING]], current: 2 };
  return {
    steps: flow.map(label),
    notes: flow.map((status) => at[status]),
    current:
      task.pickStatus === S.PICKED ? flow.length : Math.max(flow.indexOf(task.pickStatus), 0),
  };
}

/**
 * Đầu trang + khung hồ sơ của nhiệm vụ lấy hàng (object page ERP — backoffice-erp-ui B10–B11): tên là số nhiệm vụ BE cấp
 * ("PK-yyyyMMdd-nnnn", bản BE cũ chưa có thì id rút gọn), trạng thái lấy hàng; vòng đời ở đầu khung; thông số chỉ là field
 * BE trả — số đơn tra thêm nếu đủ quyền, không lộ UUID. Thao tác lấy hàng nằm ở thẻ thao tác của vùng làm việc.
 */
export function TaskInfo(props: TaskProfileProps) {
  return (
    <>
      <TaskHeader task={props.task} />
      <TaskProfile {...props} />
    </>
  );
}

/**
 * Đầu trang của nhiệm vụ: số nhiệm vụ (h1) + trạng thái, `meta` thêm (tiến độ…), `actions` góc phải (In phiếu lấy hàng).
 * Màn lấy hàng đặt header này trên cùng, khung hồ sơ (`TaskProfile`) xuống cuối — vùng làm việc lên ngay dưới đầu trang.
 */
export function TaskHeader({
  task,
  meta,
  actions,
}: {
  task: FulfillmentTask;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <ObjectHeader
      name={taskCode(task.taskId, task.taskNumber)}
      statusInline
      status={<StatusDot domain="pick" status={task.pickStatus} size="sm" />}
      meta={
        meta || task.redeliveryCaseId ? (
          <>
            {meta}
            {task.redeliveryCaseId && <RedeliveryTaskBadge task={task} />}
          </>
        ) : undefined
      }
      actions={actions}
    />
  );
}

interface TaskProfileProps {
  task: FulfillmentTask;
  actor: FulfillmentActor;
  /** Số đơn đã tra được; thiếu → id rút gọn. */
  orderNumber: string | undefined;
  /** Dòng tóm tắt ở chân khung (vd số thùng theo SKU của màn lấy hàng). */
  summary?: ReactNode;
}

/** Khung hồ sơ: vòng đời + thông số (đơn, người gán, đích, đóng gói, các mốc thời gian, khu chờ xuất). */
export function TaskProfile({ task, actor, orderNumber, summary }: TaskProfileProps) {
  const orderText = orderLabel(task.orderId, orderNumber);
  const canOpenOrder = actor.can(ORDER_PERMISSIONS.viewPage);
  const { steps, notes, current } = lifecycleOf(task);
  return (
    <>
      <ProfileFrame
        label={fulfillment.taskProfile}
        head={
          <LifecycleSteps
            label={fulfillment.taskLifecycle}
            steps={steps}
            notes={notes}
            current={current}
          />
        }
        footer={
          summary || (task.redeliveryCaseId && canOpenOrder) ? (
            <div className="space-y-2">
              {summary}
              {/* D58 §2.G: task của ca giao lại → link sang khối "Lô hàng hoàn về" của đơn */}
              {task.redeliveryCaseId && canOpenOrder && (
                <p className="text-[0.8125rem]">
                  <span className="text-ink-tertiary">{REDELIVERY_TASK_LABELS.field}: </span>
                  <Link
                    href={ADMIN_ROUTES.orders.deliveryFailureCases(task.orderId)}
                    className="text-accent-text hover:underline"
                  >
                    {REDELIVERY_TASK_LABELS.openCase}
                  </Link>
                </p>
              )}
            </div>
          ) : undefined
        }
      >
        <ProfileFact label={FIELD.order} title={task.orderId}>
          {canOpenOrder ? (
            <Link
              href={ADMIN_ROUTES.orders.detail(task.orderId)}
              className={`text-accent-text hover:underline ${MONO}`}
            >
              {orderText}
            </Link>
          ) : (
            <span className={MONO}>{orderText}</span>
          )}
        </ProfileFact>
        <ProfileFact label={FIELD.assignee} title={task.assignedUserId ?? undefined}>
          {assigneeLabel(task.assignedUserId, task.assignedUserName, actor.userId)}
        </ProfileFact>
        <ProfileFact label={FIELD.destination}>
          {task.destination ? DESTINATION[task.destination] : "—"}
        </ProfileFact>
        <ProfileFact label={FIELD.pack}>
          <StatusDot domain="pack" status={task.packStatus} size="sm" />
          {task.packedAt && (
            <span className="text-ink-tertiary block text-xs tabular-nums">
              {dt(task.packedAt)}
            </span>
          )}
        </ProfileFact>
        {task.destination === PICK_DESTINATION.STAGING && (
          <>
            <ProfileFact label={FIELD.stagingLocation}>
              <span className={MONO}>{task.stagingLocationCode ?? "—"}</span>
            </ProfileFact>
            <ProfileFact label={FIELD.movedToDispatchAt}>{dt(task.movedToDispatchAt)}</ProfileFact>
            {/* Ô đệm giữ lưới 4 cột không lộ ô trống */}
            <div aria-hidden className="bg-bg-surface" />
            <div aria-hidden className="bg-bg-surface" />
          </>
        )}
      </ProfileFrame>
    </>
  );
}
