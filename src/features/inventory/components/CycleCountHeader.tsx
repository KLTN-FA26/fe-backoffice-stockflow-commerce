"use client";

import { CYCLE_COUNT_LABELS, CYCLE_COUNT_STATUS } from "@/constants/cycle-count";

import { useAuthStore } from "@/lib/auth/auth-store";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { statusLabelVi } from "@/lib/status-map";

import { LifecycleSteps, ObjectHeader } from "@/components/shared/ObjectPage";
import { StatusDot } from "@/components/shared/StatusDot";

import { countProgress } from "../cycle-count-selectors";
import { triggerLabel } from "./cycle-count-columns";

import type { ReactNode } from "react";
import type { CycleCount } from "../cycle-count-types";

const L = CYCLE_COUNT_LABELS;
const S = CYCLE_COUNT_STATUS;
const MAIN_FLOW = [S.PLANNED, S.IN_PROGRESS, S.COMPLETED] as const;
const stepLabel = (status: string) => statusLabelVi(status, "stock") ?? status;

/** Vòng đời docs 20 §5.2: Planned → In progress → Completed; huỷ thì nhánh Planned → Cancelled. */
function lifecycleOf(status: CycleCount["status"]) {
  if (status === S.CANCELLED)
    return { steps: [stepLabel(S.PLANNED), stepLabel(S.CANCELLED)], current: 2 };
  const index = MAIN_FLOW.findIndex((step) => step === status);
  // Đã hoàn tất = qua hết các bước
  return {
    steps: MAIN_FLOW.map(stepLabel),
    current: status === S.COMPLETED ? MAIN_FLOW.length : Math.max(index, 0),
  };
}

/**
 * Đầu trang phiếu kiểm kê (docs 20 §4.2): mã phiếu + trạng thái, một dòng thông tin ngắn ngay dưới, việc chuyển trạng
 * thái bên phải (`actions`). Ô nào BE chưa trả thì bỏ, không hiện "—".
 */
export function CycleCountHeader({ count, actions }: { count: CycleCount; actions?: ReactNode }) {
  const userId = useAuthStore((state) => state.user?.userId);
  const progress = countProgress(count.lines);
  // Issue #286: BE kèm tên người được giao / tên kho cạnh id — thiếu tên thì nhãn chung, không hiện id
  const assignee = !count.assignedUserId
    ? L.unassigned
    : count.assignedUserId === userId
      ? L.assignedToYou
      : (count.assignedUserName ?? L.assignedToOther);
  const warehouse = count.warehouseName ?? count.warehouseCode;
  const facts: ReactNode[] = [
    warehouse,
    `${L.progress} ${progress.counted}/${progress.total}`,
    count.blind && L.blindBadge,
    `${L.counter}: ${assignee}`,
    count.startedAt && `${L.startedAt} ${formatDateTime(count.startedAt)}`,
    count.completedAt && `${L.completedAt} ${formatDateTime(count.completedAt)}`,
    triggerLabel(count.triggerType),
    count.plannedDate && `${L.plannedDate} ${formatDate(count.plannedDate)}`,
  ];
  const { steps, current } = lifecycleOf(count.status);
  return (
    <>
      <ObjectHeader
        name={count.countNumber}
        statusInline
        status={<StatusDot domain="stock" status={count.status} size="sm" />}
        meta={facts.filter(Boolean).map((fact, index) => (
          <span key={index} className="tabular-nums">
            {fact}
          </span>
        ))}
        actions={actions}
      />
      <div className="-mt-1 mb-5">
        <LifecycleSteps label={L.lifecycle} steps={steps} current={current} />
      </div>
      {count.note && (
        <p className="text-ink-secondary -mt-2 mb-5 text-[0.8125rem] break-words">
          <span className="text-ink-tertiary">{L.note}: </span>
          {count.note}
        </p>
      )}
    </>
  );
}
