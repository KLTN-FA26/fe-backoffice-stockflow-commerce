"use client";

import Link from "next/link";

import {
  ADMIN_ROUTES,
  PUTAWAY_DETAIL_LABELS,
  PUTAWAY_LABELS,
  PUTAWAY_SOURCE,
  PUTAWAY_TASK_STATUSES,
} from "@/constants";
import { formatNumber } from "@/lib/format";
import { statusLabelVi } from "@/lib/status-map";

import {
  LifecycleSteps,
  ObjectHeader,
  ProfileFact,
  ProfileFrame,
} from "@/components/shared/ObjectPage";
import { StatusDot } from "@/components/shared/StatusDot";

import { PutawayOriginSection } from "./PutawayOriginSection";

import type { PutawayTask } from "@/features/putaway/types";

const L = PUTAWAY_DETAIL_LABELS;
const MONO = "font-[family-name:var(--font-mono)] tabular-nums";
const [PENDING, IN_PROGRESS, DONE, CANCELLED] = PUTAWAY_TASK_STATUSES;
const stepLabel = (status: string) => statusLabelVi(status, "putaway") ?? status;

/** Vòng đời nhiệm vụ cất (docs 05 §5): Chờ cất → Đã cất; huỷ là nhánh riêng. */
function lifecycleOf(status: PutawayTask["status"]) {
  if (status === CANCELLED)
    return { steps: [stepLabel(PENDING), stepLabel(CANCELLED)], current: 2 };
  // IN_PROGRESS là trạng thái cũ (BE không còn đặt) — chỉ thêm bước đó khi nhiệm vụ đang ở trạng thái này
  const flow = status === IN_PROGRESS ? [PENDING, IN_PROGRESS, DONE] : [PENDING, DONE];
  return {
    steps: flow.map(stepLabel),
    current: status === DONE ? flow.length : Math.max(flow.indexOf(status), 0),
  };
}

/**
 * Đầu trang + khung hồ sơ của nhiệm vụ cất một thùng (object page ERP — backoffice-erp-ui B10–B11): tên là LPN (thiếu thì
 * SKU), trạng thái; vòng đời ở đầu khung; thông số 4 cột. Bin gợi ý và thẻ xác nhận nằm ở vùng làm việc bên dưới.
 */
export function PutawayProfile({ task }: { task: PutawayTask }) {
  const fromReceipt = task.source === PUTAWAY_SOURCE.RECEIPT && task.goodsReceiptId;
  const { steps, current } = lifecycleOf(task.status);
  return (
    <>
      <ObjectHeader
        name={task.lpn ?? task.sku}
        statusInline
        status={<StatusDot domain="putaway" status={task.status} size="sm" />}
      />
      <ProfileFrame
        label={L.profile}
        head={<LifecycleSteps label={L.lifecycle} steps={steps} current={current} />}
      >
        <ProfileFact label={L.sku}>
          <span className={MONO}>{task.sku}</span>
        </ProfileFact>
        <ProfileFact label={L.lot}>
          <span className={MONO}>{task.lotNumber ?? "—"}</span>
        </ProfileFact>
        <ProfileFact label={L.quantity}>
          <span className={MONO}>{L.units(formatNumber(task.quantity))}</span>
        </ProfileFact>
        <ProfileFact label={L.left}>
          <span className={MONO}>{L.units(formatNumber(task.left))}</span>
        </ProfileFact>
        <ProfileFact label={L.sourceLocation}>
          <span className={MONO}>{task.sourceLocationCode}</span>
        </ProfileFact>
        <ProfileFact label={L.target}>
          <span className={MONO}>{task.targetLocationCode ?? "—"}</span>
        </ProfileFact>
        <ProfileFact label={L.source}>
          {fromReceipt ? (
            <Link
              href={ADMIN_ROUTES.receipts.detail(task.goodsReceiptId ?? "")}
              className="text-accent-text hover:underline"
            >
              {PUTAWAY_LABELS.source.RECEIPT}
            </Link>
          ) : (
            PUTAWAY_LABELS.source[task.source]
          )}
        </ProfileFact>
        <ProfileFact label={L.warehouse}>
          {task.warehouseName ?? task.warehouseCode ?? "—"}
        </ProfileFact>
      </ProfileFrame>
    </>
  );
}

/** Phần thông tin còn lại trong vùng làm việc — WF-05 (docs 05 §4.4): thùng gỡ cách ly hoàn về cất cho đơn nào. */
export function PutawayInfoSection({ task }: { task: PutawayTask }) {
  return task.returnOrigin ? <PutawayOriginSection origin={task.returnOrigin} /> : null;
}
