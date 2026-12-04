import { useState } from "react";

import {
  LOAD_PLAN_MODE_LABELS,
  LOAD_PLAN_STATUS,
  LOAD_PLAN_STATUS_LABELS,
  UI_LABELS,
} from "@/constants";
import { vehicleTypeName } from "@/lib/domain/vehicle-type-name";
import { formatDateTime } from "@/lib/format";
import { loadPlanStatusTone } from "@/features/load-planning/plan-selectors";
import { Card } from "@/components/shared/Card";
import { MoreToggle } from "@/components/shared/MoreToggle";
import { ToneDot } from "@/components/shared/column-helpers";

import type { ReactNode } from "react";
import type { PlanDetail } from "@/features/load-planning/plan-types";

const L = UI_LABELS.loadPlan.detail;

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-ink-tertiary text-xs">{label}</dt>
      <dd className="text-ink-primary mt-0.5 text-[0.8125rem] break-words">{children}</dd>
    </div>
  );
}

const when = (iso: string | null | undefined) => (iso ? formatDateTime(iso) : null);

/**
 * "Thông tin chung": mã, trạng thái và bốn thông tin hay xem — kho, chế độ, lô giao và mốc chính (đã chốt / xuất xe: "Chốt
 * lúc", còn lại "Tính lúc"; chưa có mốc thì không hiện ô); kế hoạch đã huỷ / mở lại còn luôn hiện "Huỷ lúc" và "Lý do".
 * Loại xe cho phép, các mốc thời gian còn lại và ghi chú là thông tin phụ: nằm sau "Thêm thông tin ▾", đóng mặc định (backoffice-erp-ui mục 15).
 */
export function PlanHeaderCard({
  plan,
  warehouseLabel,
  actions,
  compact = false,
}: {
  plan: PlanDetail;
  warehouseLabel: string;
  /** Hàng nút thao tác ở góc phải. */
  actions: ReactNode;
  /** Đang chỉnh xếp tay: chỉ còn mã + trạng thái, các thông tin còn lại sau "Thêm thông tin ▾" để nhường chỗ cho khung 3D. */
  compact?: boolean;
}) {
  const [more, setMore] = useState(false);
  const showFacts = !compact || more;
  const confirmed =
    plan.status === LOAD_PLAN_STATUS.CONFIRMED || plan.status === LOAD_PLAN_STATUS.DISPATCHED;
  const mainKey = confirmed && plan.confirmedAt ? "confirmedAt" : "calculatedAt";
  const timeline: [string, string, string | null][] = [
    ["createdAt", L.createdAt, when(plan.createdAt)],
    ["calculatedAt", L.calculatedAt, when(plan.calculatedAt)],
    ["confirmedAt", L.confirmedAt, when(plan.confirmedAt)],
    ["reopenedAt", L.reopenedAt, when(plan.reopenedAt)],
    ["dispatchedAt", L.dispatchedAt, when(plan.dispatchedAt)],
    ["cancelledAt", L.cancelledAt, when(plan.cancelledAt)],
  ];
  const main = timeline.find(([key]) => key === mainKey);
  const cancelledAt = when(plan.cancelledAt);
  // Huỷ có kiểm soát (SCRUM-474): mã lý do đứng trước ghi chú
  const note = plan.cancelReason ?? plan.reopenReason;
  const reason =
    plan.cancelReasonCode && note
      ? `${UI_LABELS.shipping.ftl.controlledCancel.reasonCode[plan.cancelReasonCode]} — ${note}`
      : note;
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-ink-primary text-sm font-medium">{L.general}</h2>
          <p className="mt-1 flex items-center gap-3">
            <span className="text-accent font-mono text-base font-medium">{plan.code}</span>
            <ToneDot
              tone={loadPlanStatusTone(plan.status)}
              label={LOAD_PLAN_STATUS_LABELS[plan.status]}
            />
          </p>
        </div>
        {actions}
      </div>
      {showFacts && (
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-4">
          <Field label={L.warehouse}>{warehouseLabel}</Field>
          <Field label={L.mode}>{LOAD_PLAN_MODE_LABELS[plan.selectionMode]}</Field>
          <Field label={L.shipments}>
            {plan.shipments.length === 0 ? "—" : plan.shipments.map((s) => s.code).join(", ")}
          </Field>
          {main?.[2] && <Field label={main[1]}>{main[2]}</Field>}
          {/* Huỷ / mở lại: "Huỷ lúc" và "Lý do" luôn hiện — không nằm sau "Thêm thông tin" (owner 04/12) */}
          {cancelledAt && <Field label={L.cancelledAt}>{cancelledAt}</Field>}
          {reason && <Field label={L.reason}>{reason}</Field>}
          {more && (
            <>
              <Field label={L.vehicleTypes}>
                {plan.vehicleTypes.length === 0
                  ? "—"
                  : plan.vehicleTypes.map((type, index) => (
                      // Tên tiếng Việt; mã chỉ ở chú thích khi rê chuột (R3)
                      <span key={type.vehicleTypeId} title={type.code}>
                        {index > 0 && ", "}
                        {vehicleTypeName(type)}
                      </span>
                    ))}
              </Field>
              {timeline.map(([key, label, value]) =>
                value && key !== mainKey && key !== "cancelledAt" ? (
                  <Field key={key} label={label}>
                    {value}
                  </Field>
                ) : null,
              )}
              {plan.note && <Field label={L.note}>{plan.note}</Field>}
            </>
          )}
        </dl>
      )}
      <MoreToggle label={L.moreInfo} open={more} onOpenChange={setMore} className="mt-3" />
    </Card>
  );
}
