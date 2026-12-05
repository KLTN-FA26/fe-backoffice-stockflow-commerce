/**
 * Mặt lấy hàng của kệ trên 3D (docs 06 BR-08: kệ có bin cho lấy hàng mở ít nhất một mặt lấy hàng — `pickFaces`).
 * Mặt MỞ: một dải sơn sàn màu "được" chạy suốt mặt, ngay ngoài hàng cột — chỗ người đứng lấy hàng. Mặt ĐÓNG: một tấm
 * chắn mờ cao bằng kệ, tô màu "không" — nhìn là biết mặt nào không lấy được. Thuần, toạ độ CỤC BỘ của kệ như 2D
 * (`ShelfShape`): bắc z = 0, nam z = dài, tây x = 0, đông x = rộng; `rackParts` đưa ra toạ độ thế giới.
 */

import { WAREHOUSE_MAP_3D as R } from "@/constants";

import { shelfHeight } from "./selectors";

import type { LayoutShelf } from "./types";

/** Hộp cục bộ của một dấu mặt (tâm + cỡ), cùng dạng chi tiết kệ trong `rack-3d`. */
export interface FaceBox {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
}

export interface FaceMark {
  face: "north" | "south" | "west" | "east";
  open: boolean;
  box: FaceBox;
}

export function faceMarks(
  shelf: Pick<LayoutShelf, "footprint" | "pickFaces" | "levels">,
): FaceMark[] {
  const { width: sw, length: sl } = shelf.footprint;
  const top = shelfHeight(shelf) + 0.1;
  const strip = R.pickFaceStrip;
  const panel = R.closedFacePanel;
  // Dải sàn: mỏng, nằm ngoài mặt; tấm chắn: cao bằng kệ, sát hàng cột
  const floor = (along: "x" | "z", offset: number): FaceBox =>
    along === "x"
      ? { x: sw / 2, y: R.pickFaceHeight / 2, z: offset, w: sw, h: R.pickFaceHeight, d: strip }
      : { x: offset, y: R.pickFaceHeight / 2, z: sl / 2, w: strip, h: R.pickFaceHeight, d: sl };
  const wall = (along: "x" | "z", offset: number): FaceBox =>
    along === "x"
      ? { x: sw / 2, y: top / 2, z: offset, w: sw, h: top, d: panel }
      : { x: offset, y: top / 2, z: sl / 2, w: panel, h: top, d: sl };
  const sides: [FaceMark["face"], "x" | "z", number, number][] = [
    ["north", "x", -strip / 2 - R.post, -panel / 2],
    ["south", "x", sl + strip / 2 + R.post, sl + panel / 2],
    ["west", "z", -strip / 2 - R.post, -panel / 2],
    ["east", "z", sw + strip / 2 + R.post, sw + panel / 2],
  ];
  return sides.map(([face, along, out, edge]) => {
    const open = shelf.pickFaces[face];
    return { face, open, box: open ? floor(along, out) : wall(along, edge) };
  });
}
