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
import { CodeText } from "@/components/shared/CodeText";
import { MoreToggle } from "@/components/shared/MoreToggle";
import {
  LifecycleSteps,
  ObjectHeader,
  ProfileFact,
  ProfileFrame,
  rowFillSpans,
} from "@/components/shared/ObjectPage";
import { ToneDot } from "@/components/shared/column-helpers";

import type { ReactNode } from "react";
import type { PlanDetail } from "@/features/load-planning/plan-types";

const L = UI_LABELS.loadPlan.detail;

const when = (iso: string | null | undefined) => (iso ? formatDateTime(iso) : null);

/** Vòng đời của kế hoạch (docs 09 §5); đã huỷ là nhánh rẽ, đứng làm bước cuối. */
const MAIN_STEPS = [
  LOAD_PLAN_STATUS.DRAFT,
  LOAD_PLAN_STATUS.PLANNED,
  LOAD_PLAN_STATUS.CONFIRMED,
  LOAD_PLAN_STATUS.DISPATCHED,
] as const;

function planLifecycle(plan: PlanDetail) {
  if (plan.status === LOAD_PLAN_STATUS.CANCELLED) {
    const steps = [
      LOAD_PLAN_STATUS.DRAFT,
      ...(plan.calculatedAt ? [LOAD_PLAN_STATUS.PLANNED] : []),
      ...(plan.confirmedAt ? [LOAD_PLAN_STATUS.CONFIRMED] : []),
      LOAD_PLAN_STATUS.CANCELLED,
    ];
    return { steps, current: steps.length, endTone: "muted" as const };
  }
  const index = MAIN_STEPS.findIndex((status) => status === plan.status);
  const done = plan.status === LOAD_PLAN_STATUS.DISPATCHED;
  return { steps: MAIN_STEPS, current: done ? MAIN_STEPS.length : index, endTone: undefined };
}

/**
 * Đầu trang của kế hoạch (cùng kiểu báo giá, backoffice-erp-ui mục 10–11): mã lớn, trạng thái ngay dưới, nút bên phải; khung hồ
 * sơ có vòng đời và bốn thông tin hay xem — kho, chế độ, lô giao và mốc chính (đã chốt / xuất xe: "Chốt lúc", còn lại "Tính
 * lúc"; chưa có mốc thì không hiện ô); kế hoạch đã huỷ / mở lại còn luôn hiện "Huỷ lúc" và "Lý do". Loại xe cho phép, các mốc
 * thời gian còn lại và ghi chú là thông tin phụ: nằm sau "Thêm thông tin ▾", đóng mặc định (mục 15).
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
  const facts: [string, ReactNode][] = [
    [L.warehouse, warehouseLabel],
    [L.mode, LOAD_PLAN_MODE_LABELS[plan.selectionMode]],
    [
      L.shipments,
      plan.shipments.length > 0 && (
        <CodeText>{plan.shipments.map((shipment) => shipment.code).join(", ")}</CodeText>
      ),
    ],
    ...(main ? [[main[1], main[2]] as [string, ReactNode]] : []),
    // Huỷ / mở lại: "Huỷ lúc" và "Lý do" luôn hiện — không nằm sau "Thêm thông tin" (owner 04/12)
    [L.cancelledAt, cancelledAt],
    [L.reason, reason],
  ];
  const extra: [string, ReactNode][] = [
    [
      L.vehicleTypes,
      plan.vehicleTypes.length > 0 &&
        plan.vehicleTypes.map((type, index) => (
          // Tên tiếng Việt; mã chỉ ở chú thích khi rê chuột (R3)
          <span key={type.vehicleTypeId} title={type.code}>
            {index > 0 && ", "}
            {vehicleTypeName(type)}
          </span>
        )),
    ],
    ...timeline
      .filter(([key]) => key !== mainKey && key !== "cancelledAt")
      .map(([, label, value]) => [label, value] as [string, ReactNode]),
    [L.note, plan.note],
  ];
  const shown = [...facts, ...(more ? extra : [])].filter(([, value]) => value);
  const spans = rowFillSpans(shown.length);
  const lifecycle = planLifecycle(plan);
  const toggle = <MoreToggle label={L.moreInfo} open={more} onOpenChange={setMore} />;
  return (
    <>
      <ObjectHeader
        name={plan.code}
        status={
          <ToneDot
            tone={loadPlanStatusTone(plan.status)}
            label={LOAD_PLAN_STATUS_LABELS[plan.status]}
          />
        }
        meta={compact ? toggle : undefined}
        actions={actions}
      />
      {(!compact || more) && (
        <ProfileFrame
          label={L.general}
          head={
            <LifecycleSteps
              label={L.lifecycle}
              steps={lifecycle.steps.map((status) => LOAD_PLAN_STATUS_LABELS[status])}
              current={lifecycle.current}
              endTone={lifecycle.endTone}
            />
          }
          footer={compact ? undefined : toggle}
        >
          {shown.map(([label, value], index) => (
            <ProfileFact key={label} label={label} span={spans[index]}>
              {value}
            </ProfileFact>
          ))}
        </ProfileFrame>
      )}
    </>
  );
}
