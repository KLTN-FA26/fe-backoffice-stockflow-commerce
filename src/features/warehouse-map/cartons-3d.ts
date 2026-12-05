/**
 * Hàng trên kệ ở 3D — thuần, không side effect. Mỗi thùng vẽ là một thùng THẬT (LPN, SKU, cỡ mm) do BE trả về qua
 * xếp thử từng ô (`BinPackingService`, owner 2026-12-05): đúng số thùng, đúng cỡ; chỗ đứng trong ô là MỘT cách xếp
 * tham khảo, không phải chỗ thùng đang đứng (không lưu). Không có dữ liệu thì không vẽ — không bịa thùng (BR-05).
 */

import { WAREHOUSE_MAP_3D as R } from "@/constants";

import { levelFloorY, shelfFrame } from "./rack-3d";
import { boxOf, shelfHeight } from "./selectors";

import type { BinPackingKind } from "@/constants";
import type { BinPacking } from "@/lib/domain/bin-packing";
import type { LayoutArea, LayoutShelf } from "./types";

/** Một thùng carton; mặt +z cục bộ (mặt in tem) quay ra lối lấy hàng. */
export interface CartonPart {
  position: [number, number, number];
  size: [number, number, number];
  /** Góc quay quanh trục dọc (rad). */
  yaw: number;
  /** Sắc giấy kraft 0 / 1 / 2 (băm theo LPN — vẽ lại y hệt). */
  shade: number;
  /** LPN thật của thùng — để dán tem. */
  lpn?: string;
  sku?: string | null;
  /** STANDING: thùng đang đứng; RESERVED: chỗ một chuyến cất đang giữ. */
  kind?: BinPackingKind;
}

/** Dòng tồn tối thiểu bản đồ đọc (BE `WarehouseStockItemResponse`). */
export interface LocationStockRow {
  locationCode: string;
  sku?: string | null;
  onHand?: number | null;
}

/** Tổng tồn theo mã vị trí; dòng ẩn số lượng (đang kiểm kê) → `null` = có hàng, không rõ bao nhiêu. */
export function stockByLocation(rows: readonly LocationStockRow[]): Map<string, number | null> {
  const totals = new Map<string, number | null>();
  for (const row of rows) {
    const previous = totals.has(row.locationCode) ? totals.get(row.locationCode) : 0;
    totals.set(
      row.locationCode,
      previous == null || row.onHand == null ? null : previous + row.onHand,
    );
  }
  return totals;
}

/** Băm FNV-1a → 0, 1 hoặc 2 ổn định theo LPN. */
function shadeOf(seed: string): number {
  let hash = 2166136261;
  for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash >>> 0) % 3;
}

const MM = 1000;

/**
 * Thùng xếp thử của các ô trên một kệ → hộp trong toạ độ thế giới (m). BE: mm từ góc TRƯỚC-TRÁI trên sàn ô, x theo
 * bề rộng ô, y sâu vào trong (xa mặt lấy hàng), z lên; `widthMm` / `lengthMm` đã xoay khi `turned`. Mặt trước của ô
 * là mặt lấy hàng của kệ (nam, hoặc bắc khi kệ chỉ mở mặt bắc — khi đó "trái" của người đứng nhìn là phía x lớn).
 * Ô đang kiểm kê mù (`countHidden`) hay không vẽ được thì không có hộp nào. Kệ chỉ mở mặt tây / đông (hay không mở
 * mặt nào) vẫn lấy mặt nam làm "trước": BE xếp trong hệ bề rộng × chiều dài của ô và không biết mặt lấy hàng
 * (`BinPacker`), nên quay sang trục kia sẽ phải đổi chỗ bề rộng và chiều dài — sai cách xếp BE đã kiểm.
 */
export function packedCartonParts(
  shelf: LayoutShelf,
  packing: ReadonlyMap<string, BinPacking>,
): CartonPart[] {
  const { theta, toWorld, faceZ } = shelfFrame(shelf);
  const north = faceZ === 0;
  const yaw = -theta + (north ? Math.PI : 0);
  const parts: CartonPart[] = [];
  for (const level of shelf.levels)
    for (const bin of level.bins) {
      const found = packing.get(bin.locationCode);
      if (!found || found.countHidden || !found.drawable) continue;
      const floor = levelFloorY(shelf, level);
      const f = bin.footprint;
      for (const carton of found.placed) {
        const [w, l, h] = [carton.widthMm / MM, carton.lengthMm / MM, carton.heightMm / MM];
        const [x, y] = [carton.xMm / MM, carton.yMm / MM];
        const lx = north ? f.x + f.width - x - w / 2 : f.x + x + w / 2;
        const lz = north ? f.y + y + l / 2 : f.y + f.length - y - l / 2;
        const [wx, wz] = toWorld(lx, lz);
        parts.push({
          position: [wx, floor + carton.zMm / MM + h / 2, wz],
          size: [w, h, l],
          yaw,
          shade: shadeOf(carton.lpn),
          lpn: carton.lpn,
          sku: carton.sku,
          kind: carton.kind,
        });
      }
    }
  return parts;
}

/**
 * Điều cần báo vì không vẽ được — không bịa: ô đang kiểm kê mù, ô thiếu bề rộng / chiều dài (BE không xếp được nên
 * không trả thùng nào), và thùng của ô vẽ được mà không có chỗ (`left`: chưa đo cỡ hoặc hết chỗ).
 */
export function packingGaps(packing: ReadonlyMap<string, BinPacking>): {
  countedBins: number;
  undrawableBins: number;
  undrawnCartons: number;
} {
  const gaps = { countedBins: 0, undrawableBins: 0, undrawnCartons: 0 };
  for (const bin of packing.values()) {
    if (bin.countHidden) gaps.countedBins += 1;
    else if (!bin.drawable) gaps.undrawableBins += 1;
    else gaps.undrawnCartons += bin.left.length;
  }
  return gaps;
}

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
}

const clampDistance = (value: number) => Math.min(Math.max(value, R.focusMin), R.focusMax);

/** Camera nhìn chéo 3/4 vào mặt lấy hàng của kệ, đủ xa để thấy trọn kệ. */
export function shelfFocusPose(shelf: LayoutShelf): CameraPose {
  const b = boxOf(shelf.footprint);
  const height = shelfHeight(shelf);
  const { faceNormal, theta } = shelfFrame(shelf);
  const distance = clampDistance(Math.max(shelf.footprint.width * 0.8, height * 1.7));
  const [cx, cz] = [b.x + b.w / 2, b.y + b.h / 2];
  const side = distance * 0.35;
  return {
    position: [
      cx + faceNormal[0] * distance + Math.cos(theta) * side,
      height * 0.75 + distance * 0.3,
      cz + faceNormal[1] * distance + Math.sin(theta) * side,
    ],
    target: [cx, height * 0.45, cz],
  };
}

/** Camera nhìn từ phía nam xuống khu vực. */
export function areaFocusPose(area: LayoutArea): CameraPose {
  const b = boxOf(area.footprint);
  const distance = clampDistance(Math.max(b.w, b.h) * 0.9);
  const [cx, cz] = [b.x + b.w / 2, b.y + b.h / 2];
  return {
    position: [cx + distance * 0.3, distance * 0.8, cz + distance],
    target: [cx, 0, cz],
  };
}

/** Toàn cảnh: từ góc đông-nam nhìn vào giữa kho. */
export function overviewPose(width: number, height: number): CameraPose {
  const span = Math.max(width, height);
  return {
    position: [width * 1.1, span * 0.6, height * 1.25],
    target: [width / 2, 0, height / 2],
  };
}
