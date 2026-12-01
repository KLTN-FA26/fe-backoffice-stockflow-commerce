"use client";

import { CYCLE_COUNT_LABELS, CYCLE_COUNT_STATUS } from "@/constants/cycle-count";
import { CYCLE_COUNT_PERMISSIONS } from "@/constants/permissions";

import { usePermissionChecker } from "@/lib/auth";
import { useAuthStore } from "@/lib/auth/auth-store";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { statusLabelVi } from "@/lib/status-map";

import { Alert } from "@/components/shared/Alert";
import {
  LifecycleSteps,
  ObjectHeader,
  ProfileFact,
  ProfileFrame,
} from "@/components/shared/ObjectPage";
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
 * Đầu trang + khung hồ sơ của phiếu kiểm kê (object page ERP — backoffice-erp-ui B10–B11; docs 20 §4.2, §5.2): tên là mã
 * phiếu, việc chuyển trạng thái bên phải (`actions`), vòng đời ở đầu khung, thông số 4 cột, ghi chú ở cuối. Ghi chú và
 * sổ sách chỉ có khi BE trả — không tự dựng.
 */
export function CycleCountHeader({ count, actions }: { count: CycleCount; actions?: ReactNode }) {
  const userId = useAuthStore((state) => state.user?.userId);
  const can = usePermissionChecker();
  const progress = countProgress(count.lines);
  // Docs 20 BR-07: ai có APPROVE mới thấy sổ sách của phiếu kiểm mù; người đếm thì không.
  const booksHidden = count.blind && !can(CYCLE_COUNT_PERMISSIONS.approve);
  // Issue #286: BE kèm tên người được giao / tên kho cạnh id — thiếu tên thì nhãn chung, không hiện id
  const assignee = !count.assignedUserId
    ? L.unassigned
    : count.assignedUserId === userId
      ? L.assignedToYou
      : (count.assignedUserName ?? L.assignedToOther);
  const warehouse = count.warehouseName ?? count.warehouseCode ?? null;
  const facts = [
    [L.trigger, triggerLabel(count.triggerType)],
    [L.warehouse, warehouse],
    [L.plannedDate, count.plannedDate ? formatDate(count.plannedDate) : null],
    [L.progress, `${progress.counted}/${progress.total}`],
    [L.blind, count.blind ? L.blindBadge : null],
    [L.counter, assignee],
    [L.startedAt, count.startedAt ? formatDateTime(count.startedAt) : null],
    [L.completedAt, count.completedAt ? formatDateTime(count.completedAt) : null],
  ] as const;
  const { steps, current } = lifecycleOf(count.status);
  return (
    <>
      <ObjectHeader
        name={count.countNumber}
        statusInline
        status={<StatusDot domain="stock" status={count.status} size="sm" />}
        actions={actions}
      />
      {booksHidden && (
        <Alert tone="info" className="mb-5">
          {L.blindHint}
        </Alert>
      )}
      <ProfileFrame
        label={L.profile}
        head={<LifecycleSteps label={L.lifecycle} steps={steps} current={current} />}
        footer={
          count.note ? (
            <p className="text-ink-secondary text-[0.8125rem] break-words">
              <span className="text-ink-tertiary">{L.note}: </span>
              {count.note}
            </p>
          ) : undefined
        }
      >
        {facts.map(([label, value]) => (
          <ProfileFact key={label} label={label}>
            <span className="tabular-nums">{value ?? L.missing}</span>
          </ProfileFact>
        ))}
      </ProfileFrame>
    </>
  );
}
