/**
 * Thiết bị đặc trưng của từng loại khu vực trên cảnh 3D (docs 06 §5 "Loại khu vực") — thuần, chỉ trang trí cho
 * dễ nhận ra khu: KHÔNG vẽ hàng (pallet / thùng) vì bản đồ không phải nguồn tồn (BR-05). Dựng trong khung thẳng
 * của khu (`boxOf`, đã tính góc xoay 90°), co theo cỡ khu; khu quá nhỏ, khu vật cản, khu không ACTIVE thì bỏ.
 *
 * - RECEIVING: bục kiểm đếm có máy quét, xe nâng tay; khu rộng thêm cân sàn, xe nâng thứ hai, thùng rác.
 * - QUARANTINE: viền sàn sọc cảnh báo, bàn kiểm hàng có đèn, thùng đỏ đựng hàng lỗi, biển ở lối vào.
 * - STAGING (§4.5): vạch làn + biển đơn ở đầu mỗi làn (giữ riêng thùng theo đơn); khu rộng thêm xe nâng tay.
 * - DISPATCH (BR-22): bục quét kiểm thùng, xe đẩy máy in nhãn giao, vạch làn gom shipment; khu rộng thêm máy quấn màng.
 * - OVERFLOW (05 BR-13): cột đo chiều cao xếp, vạch vàng mỗi 0.5 m, biển; khu rộng thêm xe nâng tay.
 * - PRODUCTION: máy in + bàn thao tác; khu rộng thêm xe đẩy.
 * - Bình chữa cháy ở góc khu nhận, gom, giao, sản xuất.
 * - NON_STORAGE: không thêm gì.
 */

import { LOCATION_STATUS } from "@/constants";

import {
  bin,
  cart,
  extinguisher,
  floorScale,
  inspectionTable,
  palletJack,
  podium,
  rejectBin,
  sign,
  table,
  wrapper,
} from "./area-props-pieces";
import { boxOf } from "./selectors";

import type { Put } from "./area-props-pieces";
import type { LayoutArea } from "./types";

export type AreaPropKind = "metal" | "rubber" | "top" | "hazard" | "belt" | "sign";
export type AreaPropShape = "box" | "cylinder";

export interface AreaPropPart {
  areaId: string;
  kind: AreaPropKind;
  shape: AreaPropShape;
  /** Tâm (x thế giới, y cao, z thế giới). */
  position: [number, number, number];
  size: [number, number, number];
  /** Quay quanh trục dọc, nghiêng quanh trục X cục bộ (như chi tiết kệ). */
  rotation: [number, number];
}

/** Khu nhỏ hơn thế này (m) thì không đặt thiết bị — chật, đè nhãn khu. */
const MIN_SIDE = 2;

function propsOf(area: LayoutArea, w: number, h: number, put: Put) {
  const roomy = w > 4 && h > 3;
  switch (area.type) {
    case "RECEIVING": {
      podium(put, 0.7, h - 0.6);
      palletJack(put, w - 1.4, h - 0.7);
      if (roomy) {
        floorScale(put, w / 2, 1.1);
        palletJack(put, w - 1.4, h - 1.6);
        bin(put, 0.4, 0.4);
      }
      extinguisher(put, w - 0.3, 0.3);
      return;
    }
    case "QUARANTINE": {
      hazardBorder(put, w, h);
      sign(put, w - 0.6, h - 0.6);
      if (w > 3) inspectionTable(put, w / 2, 0.85);
      rejectBin(put, 0.6, h - 0.6);
      if (roomy) rejectBin(put, 1.3, h - 0.6);
      return;
    }
    case "STAGING":
    case "DISPATCH": {
      const lanes = Math.max(1, Math.floor(h / 2.2));
      for (let i = 1; i < lanes; i += 1)
        put("hazard", "box", [w / 2 + 0.4, 0.006, (h * i) / lanes], [w - 1.2, 0.004, 0.05]);
      if (area.type === "STAGING") {
        for (let i = 0; i < lanes; i += 1) sign(put, 0.45, (h * (i + 0.5)) / lanes);
        if (roomy) palletJack(put, w - 1.4, 0.6);
      } else {
        podium(put, 0.6, 0.9);
        if (h > 2.8) cart(put, 0.6, h - 0.8);
        if (roomy) wrapper(put, w - 1.6, h / 2);
      }
      extinguisher(put, w - 0.3, 0.3);
      return;
    }
    case "OVERFLOW": {
      const [gx, gz] = [w - 0.25, 0.25];
      put("rubber", "cylinder", [gx, 0.015, gz], [0.24, 0.03, 0.24]);
      put("metal", "cylinder", [gx, 1.5, gz], [0.06, 3, 0.06]);
      for (let y = 0.5; y < 3; y += 0.5)
        put("hazard", "cylinder", [gx, y, gz], [0.068, 0.08, 0.068]);
      sign(put, 0.45, 0.45);
      if (roomy) palletJack(put, 0.9, h - 0.7);
      return;
    }
    case "PRODUCTION": {
      const [mx, mz] = [Math.min(2, w / 2), h / 2];
      put("metal", "box", [mx, 0.6, mz], [1.8, 1.2, 1.1]);
      put("rubber", "box", [mx, 1.25, mz], [1.6, 0.1, 0.9]);
      put("rubber", "box", [mx - 0.7, 1.45, mz - 0.4], [0.3, 0.25, 0.04]);
      if (w > 4.5) table(put, mx + 2.2, mz);
      if (roomy) cart(put, mx + 2.2, h - 0.5);
      extinguisher(put, 0.3, 0.3);
      return;
    }
    default:
      return;
  }
}

/**
 * Viền sàn sọc cảnh báo quanh khu cách ly (vàng / đỏ xen kẽ, sát mép trong) — khu hàng chờ xử lý, không lấy đi
 * bán; không dựng hàng rào để vẫn đi vào kiểm được.
 */
function hazardBorder(put: Put, w: number, h: number) {
  const [t, step, y] = [0.12, 0.4, 0.007];
  const inset = t / 2;
  const stripes = (length: number, at: (c: number, l: number, kind: AreaPropKind) => void) => {
    const n = Math.max(1, Math.round(length / step));
    for (let i = 0; i < n; i += 1)
      at(((i + 0.5) * length) / n, length / n, i % 2 === 0 ? "hazard" : "belt");
  };
  stripes(w, (c, l, kind) => {
    put(kind, "box", [c, y, inset], [l, 0.004, t]);
    put(kind, "box", [c, y, h - inset], [l, 0.004, t]);
  });
  stripes(h - 2 * t, (c, l, kind) => {
    put(kind, "box", [inset, y, t + c], [t, 0.004, l]);
    put(kind, "box", [w - inset, y, t + c], [t, 0.004, l]);
  });
}

export function areaPropParts(areas: readonly LayoutArea[]): AreaPropPart[] {
  const parts: AreaPropPart[] = [];
  for (const area of areas) {
    if (area.obstacle || area.effectiveStatus !== LOCATION_STATUS.ACTIVE) continue;
    const b = boxOf(area.footprint);
    if (b.w < MIN_SIDE || b.h < MIN_SIDE) continue;
    propsOf(area, b.w, b.h, (kind, shape, [x, y, z], size) =>
      parts.push({
        areaId: area.id,
        kind,
        shape,
        position: [b.x + x, y, b.y + z],
        size,
        rotation: [0, 0],
      }),
    );
  }
  return parts;
}
