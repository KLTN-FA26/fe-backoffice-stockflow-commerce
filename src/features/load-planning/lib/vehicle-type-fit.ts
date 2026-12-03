/**
 * Loại xe trong ô chọn của kế hoạch xếp xe — tên người đọc được, kích thước và thứ tự gợi ý (hàm thuần, chỉ để hiển thị
 * và sắp xếp; BE vẫn quyết định xe nào dùng được — BR-12).
 */

import { VEHICLE_TYPE_LIMITS } from "@/constants";
import { formatDecimal } from "@/lib/format/number";

import { parcelsFitOneVehicle } from "./vehicle-type-pack";

import type { LoadParcel } from "./vehicle-type-pack";

/** Phần của loại xe mà các hàm ở đây cần. */
export interface FitVehicleType {
  vehicleTypeId: string;
  code: string;
  name: string;
  /** Loại phương tiện của danh mục (`VEHICLE_TYPE_KINDS`). */
  kind: string;
  innerLengthMm: number;
  innerWidthMm: number;
  innerHeightMm: number;
  maxPayloadKg: number;
  /** Cửa thùng (LP3-DOOR); vắng = không giới hạn. */
  doorWidthMm?: number | null;
  doorHeightMm?: number | null;
}

/**
 * Tải của các lô đang chọn (khối lượng kg, thể tích mm³) và, khi biết, từng kiện — có kiện thì "chở hết một xe" còn xét
 * kích thước từng kiện (`parcelsFitOneVehicle`), không chỉ tổng thể tích.
 */
export interface PlanLoad {
  weightKg: number;
  volumeMm3: number;
  parcels?: readonly LoadParcel[];
}

/** Lòng xe dài × rộng × cao bằng mét, một số lẻ: "3,1 × 1,6 × 1,6". */
export function vehicleTypeSize(type: FitVehicleType): string {
  return [type.innerLengthMm, type.innerWidthMm, type.innerHeightMm]
    .map((mm) => formatDecimal(mm / VEHICLE_TYPE_LIMITS.mmPerMetre, 1))
    .join(" × ");
}

const volumeOf = (type: FitVehicleType) =>
  type.innerLengthMm * type.innerWidthMm * type.innerHeightMm;

/**
 * Tải này nằm gọn trong MỘT xe loại này: khối lượng, tổng thể tích và — khi có danh sách kiện — từng kiện theo kích thước
 * (cạnh kiện, hướng xoay, cửa; `parcelsFitOneVehicle`). Không bao giờ đúng khi kiện không xếp được vừa một xe; có thể sai khi
 * xếp xen kẽ khéo mới vừa — chỉ để sắp xếp gợi ý, BE quyết định số xe.
 */
export function fitsInOne(type: FitVehicleType, load: PlanLoad): boolean {
  if (load.weightKg > type.maxPayloadKg || load.volumeMm3 > volumeOf(type)) return false;
  return !load.parcels || parcelsFitOneVehicle(load.parcels, type);
}

export interface OrderedVehicleTypes<T> {
  /** Loại ước tính đã dùng, rồi loại chở được cả tải trong một xe — mỗi nhóm theo lòng xe nhỏ trước. */
  fitting: T[];
  /** Loại còn lại (một xe không chở hết, phải dùng nhiều xe), theo loại phương tiện, thể tích rồi tải trọng tăng dần. */
  others: T[];
}

/** Nhóm theo loại phương tiện: bán tải / xe tải trước, container sau; loại lạ xuống cuối. */
const KIND_RANK: Readonly<Record<string, number>> = { PICKUP: 0, TRUCK: 1, CONTAINER: 2 };
const kindRank = (kind: string) => KIND_RANK[kind] ?? Object.keys(KIND_RANK).length;

/** Thể tích lòng xe bằng m³ (dài × rộng × cao, mm → m). */
export function vehicleTypeVolumeM3(type: FitVehicleType): number {
  return volumeOf(type) / VEHICLE_TYPE_LIMITS.mmPerMetre ** 3;
}

/**
 * Một thứ tự cho mọi ô chọn loại xe: nhóm loại phương tiện, rồi thể tích lòng xe (nhỏ trước — owner 26/11, UX-Q4), rồi tải
 * trọng (kg), rồi mã (ổn định). Thể tích trước tải trọng vì tải trọng của bốn container gần bằng nhau (26–28 t) nên xếp theo
 * tải sẽ đẩy 20' Dry — nhỏ nhất — xuống cuối.
 */
export const compareVehicleTypes = (
  a: Pick<FitVehicleType, "kind" | "maxPayloadKg" | "code"> & Partial<FitVehicleType>,
  b: Pick<FitVehicleType, "kind" | "maxPayloadKg" | "code"> & Partial<FitVehicleType>,
): number =>
  kindRank(a.kind) - kindRank(b.kind) ||
  (a.innerLengthMm !== undefined && b.innerLengthMm !== undefined
    ? volumeOf(a as FitVehicleType) - volumeOf(b as FitVehicleType)
    : 0) ||
  a.maxPayloadKg - b.maxPayloadKg ||
  a.code.localeCompare(b.code);

/** Sắp xếp một danh sách loại xe theo `compareVehicleTypes` (không đổi mảng gốc). */
export const sortVehicleTypes = <T extends Pick<FitVehicleType, "kind" | "maxPayloadKg" | "code">>(
  types: readonly T[],
): T[] => [...types].sort(compareVehicleTypes);

/**
 * Xếp loại xe: trước hết loại mà ước tính tải của các đơn đã chọn dùng (dù không phải loại nhỏ nhất), rồi loại chở được cả
 * tải trong một xe; mỗi nhóm theo loại phương tiện, thể tích rồi tải trọng tăng dần, nên container của tải 95 kg nằm cuối nhóm vừa.
 * Loại còn lại (phải dùng nhiều xe) theo sau. Chưa chọn lô nào (tải 0) và chưa có ước tính thì không có căn cứ để gom: mọi
 * loại theo loại phương tiện, thể tích rồi tải trọng tăng dần.
 */
export function orderVehicleTypes<T extends FitVehicleType>(
  types: readonly T[],
  load: PlanLoad,
  estimatedCodes: ReadonlySet<string> = new Set(),
): OrderedVehicleTypes<T> {
  const sorted = sortVehicleTypes(types);
  const noLoad = load.weightKg <= 0 && load.volumeMm3 <= 0;
  const estimated = sorted.filter((type) => estimatedCodes.has(type.code));
  const fits = sorted.filter(
    (type) => !estimatedCodes.has(type.code) && !noLoad && fitsInOne(type, load),
  );
  if (estimated.length === 0 && fits.length === 0) return { fitting: sorted, others: [] };
  const listed = new Set([...estimated, ...fits]);
  return {
    fitting: [...estimated, ...fits],
    others: sorted.filter((type) => !listed.has(type)),
  };
}
