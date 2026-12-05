/**
 * Màu kiện theo (số đơn, loại thùng) cho khung 3D, chú giải và trình soạn xếp tay.
 *
 * Khoá màu = số đơn + kích thước thùng danh định (dài × rộng × cao, trước khi xoay): BE chưa trả tên đơn vị đóng gói
 * của kiện, nên "loại thùng" là kích thước. Khoá được sắp (số đơn rồi kích thước) trước khi gán màu từ bảng màu cố định,
 * nên cùng một bộ khoá luôn ra cùng màu dù kiện nằm ở xe nào hay thứ tự nào. Màu gắn theo `ref` của kiện (cùng một
 * `ColorMap` với màu theo mặt hàng) nên khung 3D, bảng và ảnh in vẫn dùng `colorOf`.
 */

import { VEHICLE_TYPE_LIMITS, VIEWER_PALETTE } from "@/constants";
import { formatNumber } from "@/lib/format";

import { buildColorMap } from "./palette";

import type { ColorMap } from "./palette";
import type { LayoutBox } from "../types";

/** Phần của kiện cần để chọn màu: `LayoutBox` và kiện trên khay đều có. */
export type ColoredBox = Pick<LayoutBox, "ref" | "partName" | "origMm">;

/** Số đơn của từng kiện theo `ref` (= id kiện). Vắng = không rõ đơn. */
export type OrderByRef = ReadonlyMap<string, string>;

/** Số đơn của mọi kiện trong kế hoạch: kiện → lô giao → đơn. */
export function orderByPackage(
  packages: readonly { packageId: string; shipmentId: string }[],
  shipments: readonly { shipmentId: string; orderNumber?: string | null }[],
): OrderByRef {
  const orderOf = new Map(
    shipments.flatMap((s) => (s.orderNumber ? [[s.shipmentId, s.orderNumber] as const] : [])),
  );
  return new Map(
    packages.flatMap((p) => {
      const order = orderOf.get(p.shipmentId);
      return order ? [[p.packageId, order] as const] : [];
    }),
  );
}

/** Tên của từng kiện theo `ref`: LPN của thùng, chưa có thì mã nhãn kiện (SO-…-B1-C1). */
export type NameByRef = ReadonlyMap<string, string>;

export function parcelNames(
  packages: readonly { packageId: string; lpn?: string | null; labelCode: string }[],
): NameByRef {
  return new Map(packages.map((p) => [p.packageId, p.lpn || p.labelCode]));
}

/** Chữ đứng đầu nhãn rê chuột của kiện: "LPN · số đơn" (thiếu mảnh nào bỏ mảnh đó); không có gì → undefined. */
export function hoverTags(names: NameByRef, orders: OrderByRef): ReadonlyMap<string, string> {
  const refs = new Set([...names.keys(), ...orders.keys()]);
  return new Map(
    [...refs].map((ref) => [ref, [names.get(ref), orders.get(ref)].filter(Boolean).join(" · ")]),
  );
}

const cm = (mm: number) => formatNumber(mm / (VEHICLE_TYPE_LIMITS.mmPerMetre / 100));

/** "80 × 60 × 60" (cm) từ kích thước danh định mm. */
export function cartonSizeCm(origMm: ColoredBox["origMm"]): string {
  return [origMm.l, origMm.w, origMm.h].map(cm).join(" × ");
}

/** Khoá màu của một kiện: số đơn (rỗng nếu chưa rõ) + kích thước thùng. */
export function boxColorKey(box: ColoredBox, orders: OrderByRef): string {
  return `${orders.get(box.ref) ?? ""}|${box.origMm.l}x${box.origMm.w}x${box.origMm.h}`;
}

/**
 * Bảng màu cho các kiện: mỗi kiện (theo `ref`) một màu của khoá (đơn, loại thùng), kèm màu theo mặt hàng để bảng / khay
 * cũ vẫn tra được bằng tên. Quá số màu thì xoay vòng.
 */
export function buildBoxColorMap(
  boxes: readonly ColoredBox[],
  orders: OrderByRef,
  palette: readonly string[] = VIEWER_PALETTE,
): ColorMap {
  const keys = [...new Set(boxes.map((b) => boxColorKey(b, orders)))].sort((a, b) =>
    a.localeCompare(b, "vi", { numeric: true }),
  );
  const colorOfKey = new Map(keys.map((key, index) => [key, palette[index % palette.length]]));
  const map = new Map(
    buildColorMap(
      boxes.map((b) => b.partName),
      palette,
    ),
  );
  for (const box of boxes) map.set(box.ref, colorOfKey.get(boxColorKey(box, orders)) ?? palette[0]);
  return map;
}

export interface LegendRow {
  key: string;
  color: string;
  /** Số đơn; rỗng nếu chưa rõ. */
  order: string;
  /** "80 × 60 × 60" (cm). */
  cartonCm: string;
  packages: number;
  /** SKU của các kiện trong dòng (nhiều SKU thì nối " + "). */
  partName: string;
  /** Mã kiện (LPN, chưa có thì mã nhãn) của các kiện trong dòng, đã sắp — hiện ở hộp con mắt, không chen vào bảng. */
  codes: string[];
}

/** Một dòng chú giải mỗi khoá màu của các kiện đang hiện (một xe), sắp theo đơn rồi kích thước. */
export function legendRows(
  boxes: readonly ColoredBox[],
  orders: OrderByRef,
  colorMap: ColorMap,
  names: NameByRef = new Map(),
): LegendRow[] {
  const groups = new Map<
    string,
    { box: ColoredBox; parts: Set<string>; count: number; codes: string[] }
  >();
  for (const box of boxes) {
    const key = boxColorKey(box, orders);
    const group = groups.get(key) ?? { box, parts: new Set<string>(), count: 0, codes: [] };
    group.count += 1;
    const name = names.get(box.ref);
    if (name) group.codes.push(name);
    group.parts.add(box.partName);
    groups.set(key, group);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "vi", { numeric: true }))
    .map(([key, { box, parts, count, codes }]) => {
      const sorted = [...codes].sort((a, b) => a.localeCompare(b, "vi", { numeric: true }));
      return {
        key,
        color: colorMap.get(box.ref) ?? VIEWER_PALETTE[0],
        order: orders.get(box.ref) ?? "",
        cartonCm: cartonSizeCm(box.origMm),
        packages: count,
        partName: [...parts].sort((a, b) => a.localeCompare(b, "vi")).join(" + "),
        codes: sorted,
      };
    });
}
