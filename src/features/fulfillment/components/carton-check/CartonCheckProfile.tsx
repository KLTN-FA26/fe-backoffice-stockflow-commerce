"use client";

import { PACK_STATUS, UI_LABELS } from "@/constants";
import { useAuthStore } from "@/lib/auth";
import { formatDateTime } from "@/lib/format/date";
import { statusLabelVi } from "@/lib/status-map";
import { LifecycleSteps, ObjectHeader } from "@/components/shared/ObjectPage";
import { StatusDot } from "@/components/shared/StatusDot";

import { taskCode } from "../primitives";

import type { ReactNode } from "react";
import type { CartonCheckAccess } from "@/features/fulfillment/carton-check-lifecycle";
import type { CartonCheckSession } from "@/features/fulfillment/carton-check-types";

const S = UI_LABELS.cartonCheck.status;
const P = PACK_STATUS;
const stepLabel = (status: string) => statusLabelVi(status, "pack") ?? status;

/** Vòng đời phiên kiểm thùng (docs 08 §5): Chờ → Đang kiểm → Hoàn tất; huỷ là nhánh riêng. */
function lifecycleOf(status: CartonCheckSession["status"]) {
  if (status === P.CANCELLED)
    return { steps: [stepLabel(P.PENDING), stepLabel(P.CANCELLED)], current: 2 };
  const flow: string[] = [P.PENDING, P.IN_PROGRESS, P.COMPLETED];
  return {
    steps: flow.map(stepLabel),
    current: status === P.COMPLETED ? flow.length : Math.max(flow.indexOf(status), 0),
  };
}

/**
 * Đầu trang của trạm kiểm thùng (object page ERP — backoffice-erp-ui B10, B11c): tên là số đơn (thiếu thì số
 * nhiệm vụ), trạng thái phiên; vòng đời; người kiểm, mốc thời gian, đơn đã khoá chưa. Thao tác (bắt đầu, mẫu in, "Đã kiểm
 * thùng", bước kế tiếp) nằm ở góc phải trên, cùng hàng số đơn (`actions`).
 */
export function CartonCheckProfile({
  session,
  access,
  actions,
}: {
  session: CartonCheckSession;
  access: CartonCheckAccess;
  /** Nút của trạm ở góc phải trên, cùng hàng số đơn (`CartonCheckHeaderActions`). */
  actions?: ReactNode;
}) {
  const selfName = useAuthStore((state) => state.user?.fullName ?? null);
  const starter = session.startedByName ?? (access.isOwner ? selfName : null) ?? "—";
  const { steps, current } = lifecycleOf(session.status);
  // Thông tin ngắn lên dòng meta dưới số đơn, ô không có giá trị thì bỏ (backoffice-erp-ui B11c)
  const facts = [
    `${S.starter}: ${session.startedBy ? starter : S.waiting}`,
    session.startedAt && `${S.startedAt} ${formatDateTime(session.startedAt)}`,
    session.completedAt && `${S.completedAt} ${formatDateTime(session.completedAt)}`,
  ].filter(Boolean);
  return (
    <>
      <ObjectHeader
        name={session.orderNumber ?? taskCode(session.taskId, session.taskNumber)}
        statusInline
        status={<StatusDot domain="pack" status={session.status} size="sm" />}
        // Số nhiệm vụ BE cấp (mã nghiệp vụ) dưới tên — chỉ khi BE trả, không hiện id rút gọn (B17b)
        code={session.orderNumber ? (session.taskNumber ?? undefined) : undefined}
        codeLabel={S.task}
        meta={facts.map((fact) => (
          <span key={fact} className="tabular-nums">
            {fact}
          </span>
        ))}
        actions={actions}
      />
      {/* Vòng đời nằm ngoài khung, ngay dưới header (B11c) */}
      <div className="-mt-1 mb-5">
        <LifecycleSteps label={S.lifecycle} steps={steps} current={current} />
      </div>
    </>
  );
}
