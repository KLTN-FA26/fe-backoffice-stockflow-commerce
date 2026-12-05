/**
 * Từng món thiết bị dựng sẵn cho `area-props-3d` — thuần, toạ độ CỤC BỘ của khu (x theo bề rộng, z theo chiều sâu,
 * y cao, m). Mỗi món là vài hộp / trụ; chỉ thiết bị, không hàng (BR-05).
 */

import type { AreaPropKind, AreaPropShape } from "./area-props-3d";

export type Put = (
  kind: AreaPropKind,
  shape: AreaPropShape,
  local: [number, number, number],
  size: [number, number, number],
) => void;

/** Bục kiểm đếm có máy quét. */
export const podium = (put: Put, x: number, z: number) => {
  put("metal", "box", [x, 0.015, z], [0.4, 0.03, 0.4]);
  put("metal", "box", [x, 0.52, z], [0.08, 1.02, 0.08]);
  put("top", "box", [x, 1.05, z], [0.7, 0.04, 0.5]);
  put("rubber", "box", [x + 0.15, 1.1, z], [0.07, 0.05, 0.16]);
};

/** Biển chữ trên chân đế. */
export const sign = (put: Put, x: number, z: number) => {
  put("rubber", "cylinder", [x, 0.015, z], [0.28, 0.03, 0.28]);
  put("metal", "cylinder", [x, 0.7, z], [0.05, 1.4, 0.05]);
  put("sign", "box", [x, 1.45, z], [0.42, 0.28, 0.02]);
};

/** Xe đẩy hai tầng mang máy in nhãn. */
export const cart = (put: Put, x: number, z: number) => {
  for (const y of [0.3, 0.85]) put("metal", "box", [x, y, z], [0.6, 0.03, 0.5]);
  for (const dx of [-0.28, 0.28])
    for (const dz of [-0.23, 0.23]) {
      put("metal", "box", [x + dx, 0.45, z + dz], [0.03, 0.85, 0.03]);
      put("rubber", "cylinder", [x + dx, 0.06, z + dz], [0.11, 0.04, 0.11]);
    }
  put("rubber", "box", [x, 0.99, z], [0.34, 0.24, 0.3]);
};

/** Xe nâng tay: hai càng, thân bơm, cần kéo — càng hướng theo trục x. */
export const palletJack = (put: Put, x: number, z: number) => {
  for (const dz of [-0.18, 0.18]) put("hazard", "box", [x, 0.08, z + dz], [1.15, 0.07, 0.16]);
  put("hazard", "box", [x + 0.7, 0.18, z], [0.25, 0.22, 0.56]);
  put("rubber", "box", [x + 0.95, 0.68, z], [0.04, 1.05, 0.04]);
  put("rubber", "box", [x + 0.95, 1.2, z], [0.06, 0.04, 0.3]);
};

/** Cân sàn: mặt cân thấp + cột màn hình. */
export const floorScale = (put: Put, x: number, z: number) => {
  put("metal", "box", [x, 0.04, z], [1.2, 0.08, 1.2]);
  put("hazard", "box", [x, 0.085, z], [1.24, 0.01, 0.06]);
  put("metal", "box", [x - 0.75, 0.6, z], [0.06, 1.2, 0.06]);
  put("rubber", "box", [x - 0.75, 1.25, z], [0.08, 0.2, 0.3]);
};

/** Bình chữa cháy trên giá đặt sàn. */
export const extinguisher = (put: Put, x: number, z: number) => {
  put("metal", "box", [x, 0.015, z], [0.3, 0.03, 0.3]);
  put("belt", "cylinder", [x, 0.33, z], [0.17, 0.6, 0.17]);
  put("rubber", "cylinder", [x, 0.68, z], [0.06, 0.1, 0.06]);
};

/** Máy quấn màng: bàn xoay tròn + trụ có con lăn màng. */
export const wrapper = (put: Put, x: number, z: number) => {
  put("metal", "cylinder", [x, 0.05, z], [1.6, 0.1, 1.6]);
  put("rubber", "cylinder", [x, 0.105, z], [1.5, 0.01, 1.5]);
  put("metal", "box", [x + 1.05, 1.1, z], [0.18, 2.2, 0.18]);
  put("top", "cylinder", [x + 0.9, 0.9, z], [0.14, 0.5, 0.14]);
};

/** Thùng rác có nắp. */
export const bin = (put: Put, x: number, z: number) => {
  put("rubber", "cylinder", [x, 0.35, z], [0.4, 0.7, 0.4]);
  put("metal", "cylinder", [x, 0.72, z], [0.42, 0.04, 0.42]);
};

/** Bàn thao tác bốn chân. */
export const table = (put: Put, x: number, z: number, w = 1.6, d = 0.8) => {
  put("top", "box", [x, 0.9, z], [w, 0.05, d]);
  for (const dx of [-(w / 2 - 0.05), w / 2 - 0.05])
    for (const dz of [-(d / 2 - 0.05), d / 2 - 0.05])
      put("metal", "box", [x + dx, 0.44, z + dz], [0.045, 0.88, 0.045]);
};

/** Bàn kiểm hàng lỗi có đèn cần. */
export const inspectionTable = (put: Put, x: number, z: number) => {
  table(put, x, z, 1.4, 0.7);
  put("metal", "box", [x + 0.6, 1.2, z - 0.25], [0.04, 0.6, 0.04]);
  put("metal", "box", [x + 0.4, 1.5, z - 0.25], [0.42, 0.04, 0.04]);
  put("sign", "cylinder", [x + 0.2, 1.45, z - 0.25], [0.18, 0.08, 0.18]);
};

/** Thùng đỏ có nắp đựng hàng lỗi chờ xử lý. */
export const rejectBin = (put: Put, x: number, z: number) => {
  put("belt", "box", [x, 0.4, z], [0.6, 0.8, 0.5]);
  put("rubber", "box", [x, 0.82, z], [0.64, 0.04, 0.54]);
};
