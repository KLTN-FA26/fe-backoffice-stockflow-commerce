import type { PlanParcel } from "@/features/load-planning/plan-types";

/** Các kiện chưa xếp giống hệt nhau (cùng SKU, mô tả, D×R×C, khối lượng, lý do) gom thành một dòng. */
export interface UnplacedGroup {
  key: string;
  partName: string;
  productName: string | null;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  /** Khối lượng MỘT kiện (kg). */
  weightKg: number;
  /** `null` = chưa tính xếp xe (BE chỉ ghi lý do sau một lần tính). */
  reason: PlanParcel["unplacedReason"];
  parcels: PlanParcel[];
  /** Tổng khối lượng cả nhóm (kg). */
  totalWeightKg: number;
}

const keyOf = (p: PlanParcel) =>
  JSON.stringify([
    p.partName,
    p.productName ?? null,
    p.lengthMm,
    p.widthMm,
    p.heightMm,
    p.weightKg,
    p.unplacedReason ?? null,
  ]);

/** Gom theo khoá trên; giữ thứ tự xuất hiện đầu tiên của nhóm và thứ tự kiện trong nhóm. Hàm thuần, chỉ để hiển thị. */
export function groupUnplacedParcels(parcels: readonly PlanParcel[]): UnplacedGroup[] {
  const groups = new Map<string, UnplacedGroup>();
  for (const parcel of parcels) {
    const key = keyOf(parcel);
    const group = groups.get(key);
    if (group) {
      group.parcels.push(parcel);
      group.totalWeightKg += parcel.weightKg;
      continue;
    }
    groups.set(key, {
      key,
      partName: parcel.partName,
      productName: parcel.productName ?? null,
      lengthMm: parcel.lengthMm,
      widthMm: parcel.widthMm,
      heightMm: parcel.heightMm,
      weightKg: parcel.weightKg,
      reason: parcel.unplacedReason ?? null,
      parcels: [parcel],
      totalWeightKg: parcel.weightKg,
    });
  }
  return [...groups.values()];
}
