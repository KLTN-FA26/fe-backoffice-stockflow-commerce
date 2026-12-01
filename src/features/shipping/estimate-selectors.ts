/**
 * Bảng giá tham khảo của hãng (kltn-docs 09 BR-30) — hàm thuần cho bảng trong hộp thoại đặt xe.
 */

import { formatDateTime, formatNumber } from "@/lib/format";

import type { CarrierEstimate, CarrierEstimateRow } from "./estimate-schemas";

/** "Giá tham khảo lúc HH:mm dd/MM" — giờ Việt Nam (formatDateTime trả "dd/MM/yyyy HH:mm"). */
export function estimateTakenAt(iso: string): string {
  const [date, time] = formatDateTime(iso).split(" ");
  return `${time} ${date.slice(0, 5)}`;
}

/** 09 BR-30: dòng loại xe theo kế hoạch xếp xe lên đầu (loại được đặt), các dòng so sánh giữ thứ tự của BE. */
export function orderedRows(estimate: CarrierEstimate): CarrierEstimateRow[] {
  return [...estimate.rows].sort((a, b) => Number(b.planned) - Number(a.planned));
}

export const plannedRow = (estimate: CarrierEstimate): CarrierEstimateRow | undefined =>
  estimate.rows.find((row) => row.planned);

/** Tên loại xe để hiện: tên, kèm mã khi có; thiếu cả hai thì mã dịch vụ. */
export function vehicleLabel(row: CarrierEstimateRow): string {
  if (row.vehicleTypeName && row.vehicleTypeCode)
    return `${row.vehicleTypeName} (${row.vehicleTypeCode})`;
  return row.vehicleTypeName ?? row.vehicleTypeCode ?? row.serviceCode;
}

/** Quãng đường như hãng trả — đơn vị chưa được tài liệu hãng ghi rõ, nên không thêm "km". */
export function distanceLabel(distance: number | null | undefined): string {
  return distance == null ? "—" : formatNumber(distance);
}
