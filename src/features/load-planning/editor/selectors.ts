/** Số liệu và gom nhóm thuần cho màn soạn: dòng khay, kiện cùng loại / cùng bộ, số liệu xe, dòng mặt hàng. */

import { orientationsOf } from "../lib/empty-spaces";

import { weightOf } from "./parcels";

import type { LayoutOrientation } from "@/constants";
import type { DimsMm, LayoutBox } from "../types";
import type { EditVehicle, TrayParcel } from "./types";

/** Khoá kích thước KHÔNG phụ thuộc hướng xoay (ba cạnh đã sắp) — một cỡ ở hướng nào cũng là một dòng (gốc `sizeKey`). */
export const sizeKey = (dims: DimsMm): string =>
  [dims.l, dims.w, dims.h]
    .map(Math.round)
    .sort((a, b) => a - b)
    .join("x");

export interface TrayLine {
  key: string;
  partName: string;
  /** Kiện cùng tên + cỡ + cờ xoay + bộ; kiện đầu tiên là kiện sẽ được đặt khi bấm ô gợi ý. */
  parcels: readonly TrayParcel[];
}

/**
 * Gom khay thành dòng. Khoá có cả mã bộ: hai bộ khay ly khác nhau không gộp, để người soạn chọn đúng bộ cần đặt cạnh nhau
 * (LP-3 — một bộ đi cùng một xe).
 */
export function trayLines(tray: readonly TrayParcel[]): TrayLine[] {
  const lines = new Map<string, TrayParcel[]>();
  for (const parcel of tray) {
    const key = [
      parcel.partName,
      sizeKey(parcel.origMm),
      parcel.rotatable ? "r" : "f",
      parcel.kitGroup ?? "",
    ].join("|");
    lines.set(key, [...(lines.get(key) ?? []), parcel]);
  }
  return [...lines].map(([key, parcels]) => ({ key, partName: parcels[0].partName, parcels }));
}

const sameKind = (a: LayoutBox, b: LayoutBox): boolean =>
  a.partName === b.partName &&
  sizeKey(a.origMm) === sizeKey(b.origMm) &&
  a.wMm === b.wMm &&
  a.hMm === b.hMm &&
  a.dMm === b.dMm;

/** Mọi kiện trên xe cùng loại (tên, cỡ, hướng đặt) với kiện `ref` — để xoay / chuyển cả loạt. */
export function peerRefs(vehicle: EditVehicle, ref: string): string[] {
  const anchor = vehicle.boxes.find((box) => box.ref === ref);
  return anchor ? vehicle.boxes.filter((box) => sameKind(box, anchor)).map((box) => box.ref) : [];
}

/** Mọi kiện trên xe cùng bộ với kiện `ref` (rỗng nếu không thuộc bộ). */
export function kitRefs(vehicle: EditVehicle, ref: string): string[] {
  const group = vehicle.boxes.find((box) => box.ref === ref)?.kitGroup;
  return group ? vehicle.boxes.filter((box) => box.kitGroup === group).map((box) => box.ref) : [];
}

export interface VehicleStats {
  count: number;
  weightKg: number;
  weightPct: number;
  volumePct: number;
}

export function vehicleStats(vehicle: EditVehicle): VehicleStats {
  const weightKg = weightOf(vehicle.boxes);
  const volume = vehicle.boxes.reduce((sum, box) => sum + box.wMm * box.hMm * box.dMm, 0);
  const capacity = vehicle.innerMm.l * vehicle.innerMm.w * vehicle.innerMm.h;
  return {
    count: vehicle.boxes.length,
    weightKg,
    weightPct: vehicle.maxPayloadKg > 0 ? weightKg / vehicle.maxPayloadKg : 0,
    volumePct: capacity > 0 ? volume / capacity : 0,
  };
}

export interface ProductRow {
  key: string;
  partName: string;
  dims: DimsMm;
  refs: readonly string[];
}

/** Mặt hàng trên xe (cùng tên + cỡ danh định, bất kể hướng) — bảng "→ Khay" của gốc. */
export function productRows(vehicle: EditVehicle): ProductRow[] {
  const rows = new Map<string, ProductRow>();
  for (const box of vehicle.boxes) {
    const key = `${box.partName}|${sizeKey(box.origMm)}`;
    const row = rows.get(key);
    if (row) rows.set(key, { ...row, refs: [...row.refs, box.ref] });
    else rows.set(key, { key, partName: box.partName, dims: box.origMm, refs: [box.ref] });
  }
  return [...rows.values()];
}

/**
 * Hướng đặt nên thử trước cho kiện ở khay: hướng nó vừa rời (nếu có), không thì hướng của kiện cùng loại đang nằm trên xe
 * (so theo kích thước đã xếp, vì cùng dòng có thể khác thứ tự dài/rộng/cao). `null` = không có gợi ý.
 */
export function preferredOrientation(
  parcel: TrayParcel,
  vehicle: EditVehicle,
): LayoutOrientation | null {
  if (parcel.prevOrientation && parcel.rotatable) return parcel.prevOrientation;
  const peer = vehicle.boxes.find(
    (box) => box.partName === parcel.partName && sizeKey(box.origMm) === sizeKey(parcel.origMm),
  );
  if (!peer) return null;
  const pose = orientationsOf(parcel.origMm, parcel.rotatable).find(
    (o) => o.wMm === peer.wMm && o.hMm === peer.hMm && o.dMm === peer.dMm,
  );
  return pose?.orientation ?? null;
}

/** Xe còn nhận thêm được chừng này (tải trọng kg, thể tích mm³) — để báo trước trên tab và trong "Chuyển sang xe". */
export interface VehicleRoom {
  payloadLeftKg: number;
  volumeLeftMm3: number;
}

export function vehicleRoom(vehicle: EditVehicle): VehicleRoom {
  const used = vehicle.boxes.reduce((sum, box) => sum + box.wMm * box.hMm * box.dMm, 0);
  return {
    payloadLeftKg: vehicle.maxPayloadKg - weightOf(vehicle.boxes),
    volumeLeftMm3: vehicle.innerMm.l * vehicle.innerMm.w * vehicle.innerMm.h - used,
  };
}

/**
 * Xe có thể nhận các kiện này không (điều kiện CẦN: đủ tải trọng và đủ thể tích còn trống; có vừa chỗ hay không chỉ biết
 * khi đặt). `null` = có thể, còn lại là lý do.
 */
export function cannotTake(
  vehicle: EditVehicle,
  parcels: readonly Pick<LayoutBox, "weightKg" | "origMm">[],
): "weight" | "volume" | null {
  const room = vehicleRoom(vehicle);
  if (parcels.reduce((sum, p) => sum + p.weightKg, 0) > room.payloadLeftKg + 1e-9) return "weight";
  const volume = parcels.reduce((sum, p) => sum + p.origMm.l * p.origMm.w * p.origMm.h, 0);
  return volume > room.volumeLeftMm3 + 1e-9 ? "volume" : null;
}
