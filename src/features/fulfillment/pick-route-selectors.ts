/**
 * Lộ trình lấy hàng — selector thuần (docs 07 §1, BR-03.3, C17). BE sắp thứ tự và tính đường đi; FE chỉ đổi sang dạng
 * vẽ trên Kho Map 2D, không sắp lại.
 */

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
}

const hasPoint = (stop: PickRouteStop): stop is PickRouteStop & { x: number; y: number } =>
  stop.x != null && stop.y != null;

/**
 * Điểm dừng vẽ được trên bản đồ: bỏ vị trí chưa có toạ độ (danh sách vẫn hiện), số thứ tự giữ nguyên để khớp danh
 * sách. Điểm đầu tiên của lộ trình là "nên tới tiếp" — chỉ gợi ý (BR-03.3). Không có `start`: chặng 1 của BE đã đi từ
 * chỗ picker đang đứng.
 */
export function pickRoutePath(stops: readonly PickRouteStop[]): PickRoutePath {
  const first = stops[0];
  return {
    start: null,
    stops: stops.filter(hasPoint).map((stop) => ({
      sequence: stop.sequence,
      locationCode: stop.locationCode,
      x: stop.x,
      y: stop.y,
      state: stop === first ? "next" : "todo",
      path: stop.path?.map(({ x, y }) => ({ x, y })) ?? null,
    })),
  };
}
