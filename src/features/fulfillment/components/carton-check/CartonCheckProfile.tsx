"use client";

import { PACK_STATUS, UI_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { statusLabelVi } from "@/lib/status-map";
import {
  LifecycleSteps,
  ObjectHeader,
  ProfileFact,
  ProfileFrame,
} from "@/components/shared/ObjectPage";
import { StatusDot } from "@/components/shared/StatusDot";

import { taskCode } from "../primitives";

import type { ReactNode } from "react";
import type { CartonCheckAccess } from "@/features/fulfillment/carton-check-lifecycle";
import type { CartonCheckSession } from "@/features/fulfillment/carton-check-types";

const S = UI_LABELS.cartonCheck.status;
const P = PACK_STATUS;
const stepLabel = (status: string) => statusLabelVi(status, "pack") ?? status;
const dt = (iso: string | null | undefined) => (iso ? formatDateTime(iso) : "—");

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
 * Đầu trang + khung hồ sơ của trạm kiểm thùng (object page ERP — backoffice-erp-ui B10–B11): tên là số đơn (thiếu thì số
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
  const starter = access.isOwner ? S.you : (session.startedByName ?? S.waiting);
  const { steps, current } = lifecycleOf(session.status);
  return (
    <>
      <ObjectHeader
        name={session.orderNumber ?? taskCode(session.taskId, session.taskNumber)}
        statusInline
        status={<StatusDot domain="pack" status={session.status} size="sm" />}
        // Số nhiệm vụ BE cấp (mã nghiệp vụ) dưới tên — chỉ khi BE trả, không hiện id rút gọn (B17b)
        code={session.orderNumber ? (session.taskNumber ?? undefined) : undefined}
        codeLabel={S.task}
        actions={actions}
      />
      <ProfileFrame
        label={S.profile}
        head={<LifecycleSteps label={S.lifecycle} steps={steps} current={current} />}
      >
        <ProfileFact label={S.starter}>{session.startedBy ? starter : S.waiting}</ProfileFact>
        <ProfileFact label={S.startedAt}>{dt(session.startedAt)}</ProfileFact>
        <ProfileFact label={S.completedAt}>{dt(session.completedAt)}</ProfileFact>
      </ProfileFrame>
    </>
  );
}
