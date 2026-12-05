/**
 * Dựng kệ 3D từ dữ liệu kệ — thuần, không side effect, để instancing: mỗi chi tiết là một hộp (vị trí tâm,
 * cỡ, góc) trong toạ độ thế giới (x = x bản đồ, z = y bản đồ, y = cao). Khung cột ở mỗi ranh khoang (theo
 * ranh bin), giằng chéo hai bên, mỗi bin một khối trong suốt (bản đồ không phải nguồn tồn, BR-05).
 */

import { WAREHOUSE_MAP_3D as R } from "@/constants";

import { faceMarks } from "./rack-faces";
import { levelSpan, planLevel, shelfHeight, shelfTransform } from "./selectors";

import type { LayoutLevel, LayoutShelf } from "./types";

export type RackPartKind = "upright" | "brace" | "bin" | "deck" | "pickFace" | "closedFace";

export interface RackPart {
  shelfId: string;
  kind: RackPartKind;
  position: [number, number, number];
  size: [number, number, number];
  /** Quay quanh trục dọc (theo kệ) rồi quanh trục X cục bộ (giằng chéo) — thứ tự Euler "YXZ". */
  rotation: [number, number];
  /** Trạng thái bin của khối — để tô khối theo trạng thái (BR-16 `effectiveStatus`). */
  binUsable?: boolean;
  binStatus?: string;
  /** Mã vị trí của bin — bấm khối bin khi xem một kệ để mở chi tiết bin. */
  binCode?: string;
}

type Local = { x: number; y: number; z: number; w: number; h: number; d: number; tilt?: number };

/** Ranh khoang theo trục rộng của kệ: mép kệ + mọi mép bin của tầng thấp nhất. */
export function bayEdges(shelf: Pick<LayoutShelf, "footprint" | "levels">): number[] {
  const width = shelf.footprint.width;
  const edges = new Set<number>([0, width]);
  for (const bin of planLevel(shelf)?.bins ?? []) {
    edges.add(Math.round(bin.footprint.x * 1000) / 1000);
    edges.add(Math.round((bin.footprint.x + bin.footprint.width) * 1000) / 1000);
  }
  return [...edges].filter((x) => x >= 0 && x <= width).sort((a, b) => a - b);
}

/**
 * Khung cục bộ của kệ (x theo bề rộng, z theo chiều sâu) → bản đồ, xoay theo chiều kim đồng hồ như 2D
 * (`shelfTransform`). `faceZ`: z cục bộ của mặt lấy hàng (nam, hoặc bắc nếu chỉ mở mặt bắc).
 */
export function shelfFrame(shelf: Pick<LayoutShelf, "footprint" | "pickFaces">) {
  const { tx, ty, deg } = shelfTransform(shelf.footprint);
  const theta = (deg * Math.PI) / 180;
  const [cos, sin] = [Math.cos(theta), Math.sin(theta)];
  const northOnly = shelf.pickFaces.north && !shelf.pickFaces.south;
  return {
    theta,
    toWorld: (x: number, z: number): [number, number] => [
      tx + x * cos - z * sin,
      ty + x * sin + z * cos,
    ],
    faceZ: northOnly ? 0 : shelf.footprint.length,
    /** Pháp tuyến mặt lấy hàng trên bản đồ (x, z). */
    faceNormal: (northOnly ? [sin, -cos] : [-sin, cos]) as [number, number],
  };
}

type LevelSpanInput = Pick<LayoutLevel, "levelIndex" | "elevation" | "usableHeight">;

/**
 * Khoảng cao của khối bin một tầng: tầng sát sàn được nhấc lên tới `floorClearance` (kệ hở chân, owner 2026-12-05),
 * tầng trên cao giữ đúng đáy của nó. Khối giữ NGUYÊN chiều cao dùng được của tầng (nhấc cả khối, không cắt bớt): BE
 * xếp thử thùng tới hết chiều cao ô, cắt bớt thì chồng thùng đầy sẽ lòi khỏi nắp khối. Vì thế độ nhấc không vượt chỗ
 * còn trống dưới tầng kế trên (trừ `levelGap`) — giữa hai tầng luôn còn khoảng trống, khối không chồng lên tầng trên.
 */
export function binSpan(shelf: Pick<LayoutShelf, "levels">, level: LevelSpanInput) {
  const { bottom, height } = levelSpan(level);
  const above = shelf.levels
    .map((other) => levelSpan(other).bottom)
    .filter((otherBottom) => otherBottom > bottom);
  const room = above.length > 0 ? Math.min(...above) - (bottom + height) - R.levelGap : Infinity;
  const lift = Math.max(Math.min(R.floorClearance - bottom, room), 0);
  return { floor: bottom + lift, height };
}

/** Mặt đặt hàng của một tầng = đáy khối bin. */
export function levelFloorY(shelf: Pick<LayoutShelf, "levels">, level: LevelSpanInput) {
  return binSpan(shelf, level).floor;
}

/**
 * Kệ dạng khối (owner 2026-12-05): khung cột + giằng chéo giữ dáng kệ, mỗi bin là một khối trong suốt đúng mặt
 * bằng và chiều cao tầng của nó, đặt trên một tấm đáy đục (owner 2026-12-06); không beam, pallet, thùng nhựa hay nhãn.
 * Mặt lấy hàng: dải sàn xanh ở mặt mở, vàng ở mặt đóng (`faceMarks`).
 */
export function rackParts(shelf: LayoutShelf): RackPart[] {
  const { width: sw, length: sl } = shelf.footprint;
  const { theta, toWorld } = shelfFrame(shelf);
  const top = shelfHeight(shelf) + 0.1;
  const parts: RackPart[] = [];
  const add = (
    kind: RackPartKind,
    p: Local,
    bin?: { usable: boolean; status: string; code: string },
  ) => {
    const [x, z] = toWorld(p.x, p.z);
    parts.push({
      shelfId: shelf.id,
      kind,
      position: [x, p.y, z],
      size: [p.w, p.h, p.d],
      rotation: [-theta, p.tilt ?? 0],
      binUsable: bin?.usable,
      binStatus: bin?.status,
      binCode: bin?.code,
    });
  };

  const edges = bayEdges(shelf);
  const zFront = R.post / 2;
  const zBack = sl - R.post / 2;
  for (const x of edges) {
    const px = Math.min(Math.max(x, R.post / 2), sw - R.post / 2);
    add("upright", { x: px, y: top / 2, z: zFront, w: R.post, h: top, d: R.post });
    add("upright", { x: px, y: top / 2, z: zBack, w: R.post, h: top, d: R.post });
    // Giằng chéo zig-zag giữa cột trước / sau của khung
    const depth = zBack - zFront;
    for (let y = 0.15, up = true; y + R.braceStep <= top; y += R.braceStep, up = !up) {
      const length = Math.hypot(depth, R.braceStep);
      const tilt = Math.atan2(depth, R.braceStep) * (up ? 1 : -1);
      add("brace", {
        x: px,
        y: y + R.braceStep / 2,
        z: sl / 2,
        w: R.brace,
        h: length,
        d: R.brace,
        tilt,
      });
    }
  }

  // Mặt lấy hàng được / không (BR-08)
  for (const mark of faceMarks(shelf)) add(mark.open ? "pickFace" : "closedFace", mark.box);

  for (const level of shelf.levels) {
    const { floor, height } = binSpan(shelf, level);
    for (const bin of level.bins) {
      const f = bin.footprint;
      // Lùi vào trong một chút để khối không chạm cột và hai bin cạnh nhau tách được bằng mắt
      const w = Math.max(f.width - R.binInset * 2, R.binInset);
      const d = Math.max(f.length - R.binInset * 2, R.binInset);
      add("deck", {
        x: f.x + f.width / 2,
        y: floor - R.deckThickness / 2,
        z: f.y + f.length / 2,
        w: f.width,
        h: R.deckThickness,
        d: f.length,
      });
      add(
        "bin",
        { x: f.x + f.width / 2, y: floor + height / 2, z: f.y + f.length / 2, w, h: height, d },
        { usable: bin.usable, status: bin.effectiveStatus, code: bin.locationCode },
      );
    }
  }
  return parts;
}
