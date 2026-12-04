"use client";

import { useMemo, useState } from "react";

import { LOAD_ESTIMATE_LABELS, TRIAL_LABELS } from "@/constants";
import { vehicleTypeName } from "@/lib/domain/vehicle-type-name";

import { isBudgetExhausted, summarizeEstimate } from "../../lib/estimate-view";
import { colorMapForLayouts } from "../../lib/palette";
import { EstimateUnplacedTable } from "../estimate/EstimateUnplacedTable";
import { VehicleSwitcher } from "../estimate/VehicleSwitcher";
import { LayoutMetrics } from "../report/LayoutMetrics";
import { VehicleViewer } from "../viewer/VehicleViewer";

import type { EstimateVehicleType } from "../../estimate-types";
import type { TrialEstimate } from "../../trial/trial-types";

/**
 * Kết quả chạy thử trong khung 3D có sẵn của ước tính (cùng `VehicleViewer`, số liệu, bảng kiện chưa xếp). Việc "không
 * lưu" chỉ nói một lần, ở huy hiệu đầu trang. Có ô khối lượng: tải trọng xe được kiểm theo cột Total weight
 * (WF4-TRIAL-EST). Luôn ghi "Xe: tên loại xe" của xe đang xem (cả khi chỉ một xe; BE chỉ trả mã nên tên tra theo danh
 * sách loại xe đang dùng, không có thì hiện mã).
 */
export function TrialResult({
  estimate,
  vehicleTypes,
}: {
  estimate: TrialEstimate;
  vehicleTypes?: readonly EstimateVehicleType[];
}) {
  const L = TRIAL_LABELS.result;
  const R = LOAD_ESTIMATE_LABELS.result;
  const [pickedSeq, setPickedSeq] = useState<number | null>(null);
  const colorMap = useMemo(() => colorMapForLayouts(estimate.vehicles), [estimate.vehicles]);
  const vehicle = estimate.vehicles.find((v) => v.seq === pickedSeq) ?? estimate.vehicles[0];
  const vehicleType = vehicleTypes?.find((type) => type.code === vehicle?.code);

  return (
    <section aria-label={L.title} className="space-y-4">
      <h2 className="text-ink-primary text-sm font-semibold">{L.title}</h2>
      {isBudgetExhausted(estimate) && (
        <p className="text-ink-tertiary text-xs">{R.budgetExhausted}</p>
      )}
      <LayoutMetrics summary={summarizeEstimate(estimate)} />
      {vehicle ? (
        <div className="space-y-2">
          <VehicleSwitcher
            vehicles={estimate.vehicles}
            selectedSeq={vehicle.seq}
            onSelect={setPickedSeq}
          />
          <p className="text-ink-primary text-[0.8125rem]">
            <span className="text-ink-tertiary">{R.vehicle}:</span>{" "}
            <span className="font-medium">
              {vehicleType ? vehicleTypeName(vehicleType) : vehicle.code}
            </span>
          </p>
          <VehicleViewer layout={vehicle} colorMap={colorMap} />
        </div>
      ) : (
        <p className="text-ink-tertiary text-[0.8125rem]">{R.noVehicles}</p>
      )}
      <EstimateUnplacedTable unplaced={estimate.unplaced} />
    </section>
  );
}
