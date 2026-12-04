import { UI_LABELS } from "@/constants";
import { vehicleTypeName } from "@/lib/domain/vehicle-type-name";
import { formatNumber } from "@/lib/format/number";

import { InfoItem } from "../primitives";

import type { Load } from "@/features/shipping/types";

const V = UI_LABELS.shipping.ftl.vehicleSpec;

/** "5.898 × 2.352 × 2.393 mm" — kích thước trong thùng xe, dài × rộng × cao (NC-1b). */
export function formatBoxSize(vehicle: NonNullable<Load["vehicle"]>): string {
  const [l, w, h] = [vehicle.boxLengthMm, vehicle.boxWidthMm, vehicle.boxHeightMm];
  return `${formatNumber(l)} × ${formatNumber(w)} × ${formatNumber(h)} ${V.mm}`;
}

/**
 * Xe của kế hoạch, CHỈ ĐỌC (NC-1b): loại xe, kích thước trong thùng (dài × rộng × cao, mm) và tải trọng mà kế hoạch xếp xe đã
 * tính. Không sửa ở đây — muốn đổi loại xe thì dùng "Đổi loại xe" ở kế hoạch. Không có `vehicle` (BE cũ / chuyến không thuộc
 * kế hoạch) thì không hiện gì.
 */
export function LoadVehicleSpec({ load }: { load: Pick<Load, "vehicle"> }) {
  const vehicle = load.vehicle;
  if (!vehicle) return null;
  const typeName = vehicle.typeName
    ? vehicleTypeName({ code: vehicle.typeCode ?? "", name: vehicle.typeName })
    : (vehicle.typeCode ?? "—");
  return (
    <div data-testid="load-vehicle-spec" className="grid grid-cols-1 gap-3 md:grid-cols-3">
      <InfoItem label={V.type} value={typeName} />
      <InfoItem label={V.box} value={formatBoxSize(vehicle)} mono />
      <InfoItem
        label={V.payload}
        value={vehicle.maxPayloadKg != null ? `${formatNumber(vehicle.maxPayloadKg)} ${V.kg}` : "—"}
        mono={vehicle.maxPayloadKg != null}
      />
    </div>
  );
}
