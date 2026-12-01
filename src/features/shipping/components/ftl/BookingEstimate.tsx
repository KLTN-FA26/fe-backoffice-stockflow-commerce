"use client";

import Link from "next/link";

import { ADMIN_ROUTES, UI_LABELS } from "@/constants";
import { FREIGHT_BOOKING_LABELS as FB } from "@/constants/labels-freight";
import { formatMoney } from "@/lib/format";
import {
  distanceLabel,
  estimateTakenAt,
  orderedRows,
  vehicleLabel,
} from "@/features/shipping/estimate-selectors";
import { ToneDot } from "@/components/shared/column-helpers";

import { MONO } from "../primitives";

import type { CarrierEstimate } from "@/features/shipping/estimate-schemas";

const E = UI_LABELS.shipping.ftl.estimate;
const DASH = "—";

/**
 * Bảng giá tham khảo khi đặt xe qua API (kltn-docs 09 BR-30): mọi loại xe đã khai báo mã dịch vụ ở tỉnh của kho xuất,
 * dòng **loại xe theo kế hoạch xếp xe** đánh dấu và là loại được đặt; dòng khác chỉ để so sánh (không chọn được). Lý do
 * hãng từ chối (từng dòng hoặc cả bảng) hiện bằng chữ, nói ai sửa — không toast, không khoá nút tạo đơn: chặn hay không
 * là việc của chính lời gọi tạo đơn. Giá không bao giờ là phí của khách (14 BR-20). VC-11: giá chưa VAT của dòng đã xếp là
 * giá đặt được lưu; dòng từ ngưỡng trở lên so với ngân sách chuyến đánh dấu "Cần duyệt" (VC-12, BE `needsApproval`).
 */
export function BookingEstimate({
  estimate,
  isLoading,
  loadPlanId,
}: {
  /** `null`: không hỏi được (lỗi mạng) — `undefined`: chưa có. */
  estimate: CarrierEstimate | null | undefined;
  isLoading: boolean;
  loadPlanId: string | null | undefined;
}) {
  return (
    <section aria-label={E.title} className="flex flex-col gap-1.5">
      <p className="text-ink-secondary text-xs font-medium">{E.title}</p>
      {isLoading ? (
        <p role="status" className="text-ink-tertiary text-xs">
          {E.loading}
        </p>
      ) : estimate === null ? (
        <p className="text-ink-tertiary text-xs">{E.failed}</p>
      ) : estimate === undefined ? null : !estimate.available ? (
        <div className="text-ink-secondary flex flex-col gap-0.5 text-xs">
          <p className="text-ink-primary font-medium">{E.unavailable}</p>
          {estimate.reason && <p>{estimate.reason}</p>}
        </div>
      ) : (
        <>
          {estimate.reason && <p className="text-ink-secondary text-xs">{estimate.reason}</p>}
          <EstimateTable estimate={estimate} />
          <p className="text-ink-tertiary text-xs">
            {E.takenAt(estimateTakenAt(estimate.takenAt))} · {E.disclaimer}
          </p>
        </>
      )}
      <p className="text-ink-secondary text-xs">
        {E.changeVehicle}{" "}
        {loadPlanId && (
          <Link
            href={ADMIN_ROUTES.loadPlans.detail(loadPlanId)}
            className="text-accent-text underline-offset-2 hover:underline"
          >
            {E.openPlan}
          </Link>
        )}
      </p>
    </section>
  );
}

function EstimateTable({ estimate }: { estimate: CarrierEstimate }) {
  return (
    <table className="w-full border-separate border-spacing-0 text-[0.8125rem]">
      <caption className="sr-only">{E.caption}</caption>
      <thead>
        <tr className="text-ink-primary text-left text-xs font-semibold">
          <th scope="col" className="py-1 pr-2">
            {E.vehicleType}
          </th>
          <th scope="col" className="py-1 pr-2">
            {E.serviceCode}
          </th>
          <th scope="col" className="py-1 pr-2 text-right">
            {E.price}
          </th>
          <th scope="col" className="py-1 pr-2 text-right">
            {FB.priceExclVat}
          </th>
          <th scope="col" className="py-1 text-right">
            {E.distance}
          </th>
        </tr>
      </thead>
      <tbody>
        {orderedRows(estimate).flatMap((row) => {
          // Keyed by vehicle type, the row's identity: two types may be mapped to the same service code.
          const cells = (
            <tr
              key={row.vehicleTypeId}
              aria-current={row.planned ? "true" : undefined}
              className={row.planned ? "bg-bg-subtle text-ink-primary" : "text-ink-secondary"}
            >
              <td className="py-1 pr-2 align-top">
                <span className="flex flex-col gap-0.5">
                  <span>{vehicleLabel(row)}</span>
                  {row.planned && <ToneDot tone="info" label={E.planned} />}
                  {row.needsApproval && <ToneDot tone="warning" label={FB.needsApproval} />}
                </span>
              </td>
              <td className={`py-1 pr-2 align-top ${MONO}`}>{row.serviceCode}</td>
              <td className="py-1 pr-2 text-right align-top tabular-nums">
                {row.totalPrice == null ? E.noPrice : formatMoney(row.totalPrice, "VND")}
              </td>
              <td className="py-1 pr-2 text-right align-top tabular-nums">
                {row.priceExclVat == null ? DASH : formatMoney(row.priceExclVat, "VND")}
              </td>
              <td className="py-1 text-right align-top tabular-nums">
                {distanceLabel(row.distance)}
              </td>
            </tr>
          );
          return row.refusal
            ? [
                cells,
                <tr key={`${row.vehicleTypeId}-why`}>
                  <td colSpan={5} className="text-ink-secondary pb-1.5 text-xs">
                    {row.refusal}
                  </td>
                </tr>,
              ]
            : [cells];
        })}
      </tbody>
    </table>
  );
}
