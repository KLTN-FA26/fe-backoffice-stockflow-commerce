"use client";

import { LOAD_PLAN_SELECTION_MODE, UI_LABELS, VEHICLE_TYPE_LIMITS } from "@/constants";
import { formatDecimal, formatNumber } from "@/lib/format";
import { knownLoadPlanReadError } from "@/features/load-planning/errors";
import { largestParcel, sizeMetres } from "@/features/load-planning/lib/vehicle-type-fit";
import { selectedParcels } from "@/features/load-planning/lib/vehicle-type-pack";
import { fillLineOptions, totalsOf } from "@/features/load-planning/plan-selectors";

import { FillLinesPicker } from "./FillLinesPicker";
import { ModePicker } from "./ModePicker";
import { ShipmentPicker } from "./ShipmentPicker";
import { VehicleTypePicker } from "./VehicleTypePicker";

import type { TypeCollapse } from "./VehicleTypePicker";

import type { UseQueryResult } from "@tanstack/react-query";
import type { CandidateShipment, VehicleTypeOption } from "@/features/load-planning/plan-types";
import type { PlanInputsState } from "./usePlanInputsState";
import type { ShipmentWarehouses } from "./warehouse-selection";

const L = UI_LABELS.loadPlan.createForm;

/** Các khối đầu vào kế hoạch dùng ở màn lập mới và hộp thoại đổi đầu vào: lô giao, loại xe, chế độ. */
export function PlanInputsFields({
  idPrefix,
  candidates,
  types,
  inputs,
  recommendedCodes,
  consolidationAllowed = null,
  vehicleTypeCollapse = { kind: "containers" },
  warehouses,
}: {
  idPrefix: string;
  /** Lô ứng viên (cha gọi query để còn lọc lô đã mất khi gửi): một kho (đổi đầu vào) hoặc gộp mọi kho được xem (lập mới). */
  candidates: Pick<UseQueryResult<CandidateShipment[]>, "data" | "isPending" | "isError" | "error">;
  types: UseQueryResult<VehicleTypeOption[]>;
  inputs: PlanInputsState;
  /** Mã loại xe mà ước tính tải của các đơn đã chọn dùng (chỉ màn lập mới có) — hiện "Gợi ý". */
  recommendedCodes?: ReadonlySet<string>;
  /** VC-13: công tắc ghép đơn áp cho kế hoạch này (`null` = chưa biết). */
  consolidationAllowed?: boolean | null;
  /** Loại xe nào gom sau "Xem thêm": màn lập mới gom container; hộp thoại đổi đầu vào chỉ hiện loại đã chọn + vài loại. */
  vehicleTypeCollapse?: TypeCollapse;
  /** Màn lập mới: kho của từng lô, kho đã khoá theo lô đã chọn (không có bước chọn kho trước). */
  warehouses?: ShipmentWarehouses;
}) {
  const { shipments, packages, weightKg, volumeMm3 } = totalsOf(
    candidates.data ?? [],
    inputs.shipments,
  );
  const parcels = selectedParcels(candidates.data ?? [], inputs.shipments);
  const biggest = largestParcel(parcels);
  const cargo = [
    L.cargoShipments(shipments),
    L.cargoPackages(packages),
    L.cargoVolume(formatDecimal(volumeMm3 / VEHICLE_TYPE_LIMITS.mmPerMetre ** 3, 1)),
    L.cargoWeight(formatNumber(weightKg)),
    ...(biggest
      ? [L.cargoLargestParcel(sizeMetres(biggest.lengthMm, biggest.widthMm, biggest.heightMm))]
      : []),
  ].join(" · ");
  const hasRecommendation = (recommendedCodes?.size ?? 0) > 0;
  return (
    <div className="space-y-5">
      <section aria-labelledby={`${idPrefix}-shipments`} className="space-y-2">
        <h3 id={`${idPrefix}-shipments`} className="text-ink-primary text-sm font-medium">
          {L.shipmentsTitle} <span className="text-danger">*</span>
        </h3>
        <ShipmentPicker
          candidates={candidates.data}
          loading={candidates.isPending}
          failed={
            candidates.isError
              ? (knownLoadPlanReadError(candidates.error) ?? L.candidatesFailed)
              : null
          }
          selected={inputs.shipments}
          onToggle={inputs.toggleShipment}
          onSetAll={inputs.setShipments}
          consolidationAllowed={consolidationAllowed}
          warehouses={warehouses}
        />
      </section>
      <section aria-labelledby={`${idPrefix}-types`} className="space-y-2">
        <h3 id={`${idPrefix}-types`} className="text-ink-primary text-sm font-medium">
          {L.vehicleTypesTitle} <span className="text-danger">*</span>
        </h3>
        {shipments > 0 && (
          <div className="border-border-default bg-bg-subtle space-y-0.5 rounded-[var(--r-sm)] border px-3 py-2">
            <p className="text-ink-primary text-[0.8125rem]">
              <span className="font-medium">{L.cargoTitle}:</span> {cargo}
            </p>
            <p className="text-ink-tertiary text-xs">{L.cargoEstimateHint}</p>
          </div>
        )}
        {hasRecommendation && (
          <p className="text-ink-tertiary text-xs">{L.vehicleTypesHintEstimated}</p>
        )}
        <VehicleTypePicker
          types={types.data}
          loading={types.isPending}
          failed={types.isError}
          selected={inputs.vehicleTypes}
          onToggle={inputs.toggleVehicleType}
          load={{
            weightKg,
            volumeMm3,
            parcels,
          }}
          recommendedCodes={recommendedCodes}
          collapse={vehicleTypeCollapse}
        />
      </section>
      <section aria-labelledby={`${idPrefix}-mode`} className="space-y-2">
        <h3 id={`${idPrefix}-mode`} className="text-ink-primary text-sm font-medium">
          {L.modeTitle}
        </h3>
        <ModePicker name={`${idPrefix}-mode-radio`} value={inputs.mode} onChange={inputs.setMode} />
        {inputs.mode === LOAD_PLAN_SELECTION_MODE.PRIORITY_FILL && (
          <FillLinesPicker
            idPrefix={idPrefix}
            options={fillLineOptions(candidates.data ?? [], inputs.shipments).map((o) => ({
              orderLineId: o.orderLineId,
              label: L.fillLine(o.shipmentCode, o.sku, o.packages, o.productName),
              ariaLabel: L.fillAria(o.shipmentCode, o.sku),
            }))}
            ticked={inputs.fillLines}
            onToggle={inputs.toggleFillLine}
          />
        )}
      </section>
    </div>
  );
}
