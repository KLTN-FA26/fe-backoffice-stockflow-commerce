"use client";

import { cn } from "cn";

import { INVENTORY_LABELS } from "@/constants/inventory";
import { STOCK_ADJUSTMENT_STATUS } from "@/constants/statuses";

import { formatDateTime } from "@/lib/format/date";
import { statusLabelVi } from "@/lib/status-map";

import { InlineFacts, LifecycleSteps, ObjectHeader } from "@/components/shared/ObjectPage";
import { StatusDot } from "@/components/shared/StatusDot";

import { adjustmentReasonLabel, formatAdjustmentDelta } from "../selectors";

import type { ReactNode } from "react";
import type { StockAdjustment } from "../types";

const S = STOCK_ADJUSTMENT_STATUS;
const stepLabel = (status: string) => statusLabelVi(status, "stock") ?? status;

/** Vòng đời docs 20 §5.3: Chờ duyệt → một trong Đã ghi sổ / Từ chối / Đã rút (ADJUSTMENT_TRANSITIONS). */
function lifecycleOf(status: string) {
  if (status === S.PENDING_APPROVAL)
    return { steps: [stepLabel(S.PENDING_APPROVAL), stepLabel(S.POSTED)], current: 0 };
  return { steps: [stepLabel(S.PENDING_APPROVAL), stepLabel(status)], current: 2 };
}

/** Hồ sơ một phiếu điều chỉnh — dùng ở trang chi tiết và modal xem nhanh từ danh sách. */
export function AdjustmentProfile({
  item,
  actions,
  layout = "page",
}: {
  item: StockAdjustment;
  actions?: ReactNode;
  /** `dialog`: modal xem nhanh — vòng đời ngay dưới header, thông số xếp cột, nút duyệt ở chân modal. */
  layout?: "page" | "dialog";
}) {
  const dialog = layout === "dialog";
  const L = INVENTORY_LABELS;
  const at = (iso: string | null | undefined) => (iso ? formatDateTime(iso) : null);
  // Issue #286: BE trả tên cạnh id người; BE cũ / người lạ thì vẫn hiện id như trước. Ô trống tự bỏ (InlineFacts).
  const facts = [
    [L.adjustmentDelta, formatAdjustmentDelta(item)],
    [L.reason, adjustmentReasonLabel(item.reason)],
    [L.requestedBy, item.requestedByName ?? item.requestedBy],
    [L.requestedAt, at(item.requestedAt)],
    [L.countedBy, item.countedByName ?? item.countedBy],
    [L.decidedBy, item.decidedByName ?? item.decidedBy],
    [L.decidedAt, at(item.decidedAt)],
    [L.postedAt, at(item.postedAt)],
    [L.withdrawnAt, at(item.withdrawnAt)],
  ] as const;
  const notes = [
    [L.note, item.note],
    [L.rejectionReason, item.rejectionReason],
  ].filter(([, value]) => value);
  const { steps, current } = lifecycleOf(item.status);
  const lifecycle = (
    <LifecycleSteps
      label={L.adjustmentLifecycle}
      steps={steps}
      current={current}
      // Từ chối = chấm đỏ, Đã rút = xám — không tô xanh như ghi sổ thành công
      endTone={
        item.status === S.REJECTED ? "danger" : item.status === S.WITHDRAWN ? "muted" : undefined
      }
    />
  );
  return (
    // Trang chi tiết kiểu object page (backoffice-erp-ui B10–B11): đầu trang = mã phiếu + trạng thái + nút duyệt,
    // dòng phụ là thùng bị điều chỉnh, dải thông tin ngắn + vòng đời + giải thích — không khung card (B11c).
    <>
      <ObjectHeader
        name={item.number}
        statusInline
        status={<StatusDot domain="stock" status={item.status} size="sm" />}
        meta={
          <>
            {[
              [L.sku, item.sku],
              [L.location, item.locationCode],
              [L.lot, item.lotNumber],
            ]
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <span key={label}>
                  {label}{" "}
                  <span className="text-ink-primary font-[family-name:var(--font-mono)]">
                    {value}
                  </span>
                </span>
              ))}
          </>
        }
        actions={dialog ? undefined : actions}
      />
      {dialog ? (
        <>
          <div className="-mt-2 mb-5">{lifecycle}</div>
          <InlineFacts grid label={L.adjustmentProfile} facts={facts} />
          {notes.length > 0 && (
            <div className="space-y-3 border-t border-(--table-line) pt-4">
              {/* Trông như ô nhập chỉ đọc (nhãn trên, khung field bên dưới) — đọc ra là nội dung người nhập */}
              {notes.map(([label, value]) => (
                <div key={label} className="space-y-1.5">
                  <p className="text-ink-primary text-[0.8125rem] font-medium">{label}</p>
                  <p
                    className={cn(
                      "border-border-default bg-bg-subtle text-ink-primary min-h-9 rounded-(--field-radius) border px-3 py-2 text-sm break-words whitespace-pre-line",
                      label === L.rejectionReason && "border-danger/30 bg-danger/5",
                    )}
                  >
                    {value}
                  </p>
                </div>
              ))}
            </div>
          )}
          {actions && (
            <div className="border-border-default bg-bg-subtle -mx-5 mt-5 -mb-5 flex justify-end rounded-b-[var(--r-xl)] border-t px-5 py-3.5">
              {actions}
            </div>
          )}
        </>
      ) : (
        <>
          <InlineFacts label={L.adjustmentProfile} facts={facts} />
          <div className="mb-5">{lifecycle}</div>
          {notes.map(([label, value]) => (
            <p key={label} className="text-ink-secondary mb-2 max-w-[68ch] text-sm break-words">
              <span className="text-ink-tertiary">{label}: </span>
              {value}
            </p>
          ))}
        </>
      )}
    </>
  );
}
