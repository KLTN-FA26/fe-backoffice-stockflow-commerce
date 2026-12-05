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

import { InlineFacts, LifecycleSteps, ObjectHeader } from "@/components/shared/ObjectPage";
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

const META = "text-ink-primary font-[family-name:var(--font-mono)]";

/**
 * Đầu trang nhiệm vụ cất một thùng — trang có luồng trạng thái nên không bọc card (backoffice-erp-ui B11c): tên là LPN
 * (thiếu thì SKU) + trạng thái, dòng phụ SKU / lô; vòng đời ngay dưới, ngoài mọi khung; vài thông số ngắn thành một
 * dải (ô trống tự bỏ). Kho không nhắc lại — đã có ở breadcrumb. Bin gợi ý và thẻ xác nhận nằm ở vùng làm việc bên dưới.
 */
export function PutawayProfile({ task }: { task: PutawayTask }) {
  const fromReceipt = task.source === PUTAWAY_SOURCE.RECEIPT && task.goodsReceiptId;
  const { steps, current } = lifecycleOf(task.status);
  const mono = (value: string | null | undefined) =>
    value ? <span className={MONO}>{value}</span> : null;
  const facts = [
    [L.quantity, mono(L.units(formatNumber(task.quantity)))],
    // "Còn phải cất" chỉ khi đã cất một phần — bằng số lượng thì lặp lại vô ích
    [L.left, task.left !== task.quantity ? mono(L.units(formatNumber(task.left))) : null],
    [L.sourceLocation, mono(task.sourceLocationCode)],
    [L.target, mono(task.targetLocationCode)],
    [
      L.source,
      fromReceipt ? (
        <Link
          href={ADMIN_ROUTES.receipts.detail(task.goodsReceiptId ?? "")}
          className="text-accent-text hover:underline"
        >
          {PUTAWAY_LABELS.source.RECEIPT}
        </Link>
      ) : (
        PUTAWAY_LABELS.source[task.source]
      ),
    ],
  ] as const;
  return (
    <>
      <ObjectHeader
        name={task.lpn ?? task.sku}
        statusInline
        status={<StatusDot domain="putaway" status={task.status} size="sm" />}
        meta={
          <>
            {[
              [L.sku, task.sku],
              [L.lot, task.lotNumber],
            ]
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <span key={label}>
                  {label} <span className={META}>{value}</span>
                </span>
              ))}
          </>
        }
      />
      <div className="mb-5 space-y-4">
        <LifecycleSteps label={L.lifecycle} steps={steps} current={current} />
        <InlineFacts label={L.profile} facts={facts} />
      </div>
    </>
  );
}

/** Phần thông tin còn lại trong vùng làm việc — WF-05 (docs 05 §4.4): thùng gỡ cách ly hoàn về cất cho đơn nào. */
export function PutawayInfoSection({ task }: { task: PutawayTask }) {
  return task.returnOrigin ? <PutawayOriginSection origin={task.returnOrigin} /> : null;
}
