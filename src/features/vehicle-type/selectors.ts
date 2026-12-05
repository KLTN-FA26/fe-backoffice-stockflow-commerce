/**
 * Hiển thị loại xe — thuần, không side effect. Kích thước BE tính bằng mm; bảng hiện mm có dấu chấm hàng nghìn và ghi
 * "(mm)" ở tiêu đề cột; ô nhập mm có dòng quy đổi mét bên dưới. Thể tích thùng = D × R × C (mm³ → m³).
 */

import { UI_LABELS, VEHICLE_TYPE_KIND, VEHICLE_TYPE_LIMITS as LIMITS } from "@/constants";
import { formatFixed, formatNumber } from "@/lib/format";

import type { VehicleType } from "./types";

const L = UI_LABELS.vehicleType;

/** Một cạnh: 5898 → "5,898". */
export function formatMetres(mm: number): string {
  return formatFixed(mm / LIMITS.mmPerMetre, 3);
}

/** Ba cạnh lòng xe bằng mm, dấu chấm hàng nghìn: "5.898 × 2.352 × 2.393" (đơn vị mm ghi ở tiêu đề cột). */
export function formatInnerSizeMm(
  row: Pick<VehicleType, "innerLengthMm" | "innerWidthMm" | "innerHeightMm">,
): string {
  return [row.innerLengthMm, row.innerWidthMm, row.innerHeightMm].map(formatNumber).join(" × ");
}

/**
 * Cửa thùng bằng mm như kích thước: "2.340 × 2.280"; một phía chưa đặt hiện "—" ở phía đó; cả hai null = không giới hạn
 * → "—".
 */
export function formatDoorMm(row: Pick<VehicleType, "doorWidthMm" | "doorHeightMm">): string {
  const { doorWidthMm: width, doorHeightMm: height } = row;
  if (width == null && height == null) return L.noDoor;
  return `${width == null ? L.noDoor : formatNumber(width)} × ${height == null ? L.noDoor : formatNumber(height)}`;
}

/** Nhóm loại phương tiện nhỏ → lớn (như ô chọn loại xe của kế hoạch xếp xe): bán tải, xe tải, container; loại lạ cuối. */
const KIND_ORDER: readonly string[] = [
  VEHICLE_TYPE_KIND.PICKUP,
  VEHICLE_TYPE_KIND.TRUCK,
  VEHICLE_TYPE_KIND.CONTAINER,
];
const kindRank = (kind: string) => {
  const at = KIND_ORDER.indexOf(kind);
  return at === -1 ? KIND_ORDER.length : at;
};

/** Dòng đủ để sắp xếp (`kind` nhận chuỗi lạ để loại lạ xuống cuối). */
type SortableRow = { kind: string; maxPayloadKg: number; code: string };

/**
 * Thứ tự chọn: theo loại phương tiện, rồi tải trọng tăng dần, rồi mã (ổn định). KHÔNG dùng cho danh sách loại xe — danh sách
 * giữ thứ tự của BE (mới thay đổi trước, owner WF04).
 */
export function compareVehicleTypeRows(
  a: SortableRow,
  b: SortableRow,
): number {
  return (
    kindRank(a.kind) - kindRank(b.kind) ||
    a.maxPayloadKg - b.maxPayloadKg ||
    a.code.localeCompare(b.code)
  );
}

/** Danh mục sắp theo `compareVehicleTypeRows` (không đổi mảng gốc). */
export function sortVehicleTypeRows<T extends SortableRow>(
  rows: readonly T[],
): T[] {
  return [...rows].sort(compareVehicleTypeRows);
}

/** Một cạnh hợp lệ theo BE (`@Min(1) @Max(30000)`, số nguyên mm). */
export function isValidDimensionMm(mm: number | undefined): mm is number {
  return mm !== undefined && Number.isInteger(mm) && mm >= 1 && mm <= LIMITS.dimensionMaxMm;
}

/** Thể tích thùng (m³) từ ba cạnh bằng mm; thiếu hoặc ngoài giới hạn BE → `null`. */
export function volumeM3(
  lengthMm: number | undefined,
  widthMm: number | undefined,
  heightMm: number | undefined,
): number | null {
  const sides = [lengthMm, widthMm, heightMm];
  // Cùng luật với form / BE: số nguyên 1..30.000 mm — nằm ngoài thì không có thể tích đáng tin để hiện
  if (sides.some((side) => !isValidDimensionMm(side))) return null;
  const [l = 0, w = 0, h = 0] = sides;
  return (l * w * h) / LIMITS.cubicMmPerCubicMetre;
}

/** "33,20 m³" (2 số lẻ). */
export function formatVolume(volume: number): string {
  return `${formatFixed(volume, 2)} ${L.unitM3}`;
}

/** "28.200 kg" (tối đa 3 số lẻ như BE). */
export function formatPayload(kg: number): string {
  return `${formatNumber(kg)} ${L.unitKg}`;
}
