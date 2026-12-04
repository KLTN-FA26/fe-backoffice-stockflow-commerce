/**
 * Lộ trình lấy hàng — selector thuần (docs 07 §1, BR-03.3, C17). BE sắp thứ tự và tính đường đi; FE chỉ đổi sang dạng
 * vẽ trên Kho Map 2D, không sắp lại.
 */

import { PICK_LINE_LABELS } from "@/constants";

import type { PickRouteStop } from "./types";

/** Cùng hình dạng `RouteMapPath` của bản đồ kho (trang ghép hai feature — feature không import feature khác). */
export interface PickRoutePath {
  start: null;
  stops: {
    sequence: number;
    locationCode: string;
    x: number;
    y: number;
    state: "next" | "todo";
    /** Đường đi BE tính tới điểm này (cả hai đầu); null → nối thẳng. */
    path: { x: number; y: number }[] | null;
  }[];
  /** Mọi bin cần tới kèm LPN thùng cần lấy — bấm kệ trên bản đồ thì liệt kê. */
  targets: { locationCode: string; sequence: number; note?: string }[];
}

const hasPoint = (stop: PickRouteStop): stop is PickRouteStop & { x: number; y: number } =>
  stop.x != null && stop.y != null;

/**
 * Điểm dừng vẽ được trên bản đồ: bỏ vị trí chưa có toạ độ (danh sách vẫn hiện), số thứ tự giữ nguyên để khớp danh
 * sách. Điểm đầu tiên của lộ trình là "nên tới tiếp" — chỉ gợi ý (BR-03.3). Không có `start`: chặng 1 của BE đã đi từ
 * chỗ picker đang đứng.
 *
 * Các tầng của cùng một cột kệ chung một điểm đứng, và BE xếp chúng liền nhau (khoảng cách 0) → gộp các điểm liền kề
 * trùng toạ độ thành một chấm mang số của điểm đầu nhóm; không gộp thì bộ vẽ dời các chấm trùng sang ngang, tràn qua kệ
 * bên cạnh.
 */
export function pickRoutePath(
  stops: readonly PickRouteStop[],
  /** LPN của dòng lấy hàng theo lineId — ghi chú cho bin khi bấm kệ. */
  lpnOf: (lineId: string) => string | null | undefined = () => undefined,
): PickRoutePath {
  const first = stops[0];
  const placed = stops.filter(hasPoint);
  const merged = placed.filter(
    (stop, i) => i === 0 || stop.x !== placed[i - 1]?.x || stop.y !== placed[i - 1]?.y,
  );
  const targets = stops.map((stop) => {
    const lpns = stop.lineIds.flatMap((id) => lpnOf(id) ?? []);
    return {
      locationCode: stop.locationCode,
      sequence: stop.sequence,
      // Một thùng → LPN của nó; nhiều thùng cùng bin → số thùng (danh sách đủ ở hộp quét)
      ...(lpns.length === 1 && { note: lpns[0] }),
      ...(lpns.length > 1 && { note: PICK_LINE_LABELS.route.cartons(lpns.length) }),
    };
  });
  return {
    start: null,
    targets,
    stops: merged.map((stop) => ({
      sequence: stop.sequence,
      locationCode: stop.locationCode,
      x: stop.x,
      y: stop.y,
      state: stop === first ? "next" : "todo",
      path: stop.path?.map(({ x, y }) => ({ x, y })) ?? null,
    })),
  };
}
