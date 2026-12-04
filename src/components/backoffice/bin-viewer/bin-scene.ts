/**
 * Hình học khung 3D ô kệ — thuần, không three. Toạ độ BE (mm, từ góc trước-trái trên sàn ô): x theo bề rộng ô, y theo
 * chiều dài (sâu vào), z lên. Trong cảnh: X = x, Y = z (lên), Z = y; tâm ô ở gốc, cạnh dài nhất của khung = `SCENE_SPAN`.
 */

import type { BinViewKind } from "@/constants";

export type Vec3 = [number, number, number];

export type BinCartonTone = "standing" | "reserved" | "incoming";

export interface BinViewerCarton {
  id: string;
  label: string;
  xMm: number;
  yMm: number;
  zMm: number;
  widthMm: number;
  lengthMm: number;
  heightMm: number;
  tone: BinCartonTone;
}

export interface BinViewerBin {
  widthMm: number;
  lengthMm: number;
  /** null = tầng không giới hạn cao: khung cao tới thùng cao nhất, nắp nét đứt. */
  heightMm: number | null;
}

export interface SceneBox {
  id: string;
  label: string;
  tone: BinCartonTone;
  position: Vec3;
  size: Vec3;
}

export interface BinScene {
  width: number;
  height: number;
  depth: number;
  /** Ô không giới hạn cao: vẽ nắp nét đứt thay vì viền liền. */
  openTop: boolean;
  boxes: SceneBox[];
  cameraDistance: number;
}

/** Cạnh dài nhất của khung trong cảnh (đơn vị three). */
export const SCENE_SPAN = 4;
/** Ô không có chiều cao và không có thùng: khung cao tượng trưng bằng nửa cạnh ngắn của sàn. */
const OPEN_TOP_FALLBACK = 0.5;
/** Thùng thu nhỏ một chút để viền hai thùng sát nhau không chồng lên nhau. */
const SHRINK = 0.995;

export function binScene(bin: BinViewerBin, cartons: readonly BinViewerCarton[]): BinScene {
  const tallest = cartons.reduce((max, c) => Math.max(max, c.zMm + c.heightMm), 0);
  const heightMm =
    bin.heightMm ??
    (tallest > 0 ? tallest : Math.min(bin.widthMm, bin.lengthMm) * OPEN_TOP_FALLBACK);
  const longest = Math.max(bin.widthMm, bin.lengthMm, heightMm, 1);
  const scale = SCENE_SPAN / longest;
  const width = bin.widthMm * scale;
  const depth = bin.lengthMm * scale;
  const height = heightMm * scale;
  const boxes = cartons.map((c) => ({
    id: c.id,
    label: c.label,
    tone: c.tone,
    position: [
      (c.xMm + c.widthMm / 2) * scale - width / 2,
      (c.zMm + c.heightMm / 2) * scale - height / 2,
      (c.yMm + c.lengthMm / 2) * scale - depth / 2,
    ] as Vec3,
    size: [
      c.widthMm * scale * SHRINK,
      c.heightMm * scale * SHRINK,
      c.lengthMm * scale * SHRINK,
    ] as Vec3,
  }));
  return {
    width,
    height,
    depth,
    openTop: bin.heightMm === null,
    boxes,
    cameraDistance: SCENE_SPAN * 1.25,
  };
}

/** Độ lệch nhỏ để camera nhìn thẳng xuống không bị lật trục. */
const TOP_EPSILON = 0.0001;

/** Vị trí camera của ba góc nhìn nhanh; mặt trước ô (y = 0) nằm ở z âm nên camera "trước" đứng phía z âm. */
export function binCameraPosition(kind: BinViewKind, distance: number, sceneHeight: number): Vec3 {
  switch (kind) {
    case "top":
      return [0, distance * 1.3, -TOP_EPSILON];
    case "front":
      return [0, sceneHeight * 0.4, -distance * 1.2];
    case "iso":
      return [distance * 0.55, distance * 0.6, -distance * 0.8];
  }
}
