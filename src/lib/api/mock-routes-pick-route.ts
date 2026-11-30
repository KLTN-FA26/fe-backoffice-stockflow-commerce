/**
 * Mock route — lộ trình lấy hàng `GET /fulfillment/tasks/{id}/route` (docs 07 §1, BR-03.3, C17; BE #522). Chỉ dùng khi
 * USE_MOCK=true. Mỗi điểm dừng là một vị trí còn dòng OPEN; thứ tự gần nhất trước (Manhattan) từ vị trí vừa lấy thùng,
 * chưa lấy thì từ khu chờ xuất (task STAGING), không có thì từ mã nhỏ nhất. Vị trí chưa có trên bản đồ nằm cuối.
 */

import { FULFILLMENT_PICK_PERMISSIONS as PICK } from "@/constants";

import { registerMockRoute } from "./mock-adapter";
import { pointOf } from "./mock-putaway-trips-store";
import {
  canSee,
  currentActor,
  forbidden,
  getFulfillmentStore,
  routeParam,
  taskNotFound,
} from "./mock-routes-fulfillment-store";
import { getMockPickLines } from "./mock-routes-pick-lines-store";
import { beOk } from "./mock-routes-purchase-orders-store";

type Point = { x: number; y: number };

const manhattan = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function registerPickRouteMockRoute(): void {
  registerMockRoute("GET", "/fulfillment/tasks/:id/route", async (config) => {
    const actor = await currentActor();
    if (!actor.can(PICK.read)) return forbidden();
    const task = (await getFulfillmentStore()).get(routeParam(config, "id"));
    if (!task || !canSee(task, actor)) return taskNotFound();
    const lines = await getMockPickLines(task);

    const byCode = new Map<string, string[]>();
    for (const line of lines.filter((l) => l.status === "OPEN")) {
      byCode.set(line.locationCode, [...(byCode.get(line.locationCode) ?? []), line.lineId]);
    }
    const codes = [...byCode.keys()].sort();
    const placed = codes.flatMap((code) => {
      const point = pointOf(code);
      return point ? [{ code, point }] : [];
    });
    const unplaced = codes.filter((code) => !pointOf(code));

    const lastPicked = lines
      .filter((l) => l.pickedAt && (l.status === "PICKED" || l.status === "STAGED"))
      .sort((a, b) => (a.pickedAt ?? "").localeCompare(b.pickedAt ?? ""))
      .at(-1);
    let from =
      (lastPicked && pointOf(lastPicked.locationCode)) ??
      (task.destination === "STAGING" && task.stagingLocationCode
        ? pointOf(task.stagingLocationCode)
        : null) ??
      placed[0]?.point ??
      null;

    const ordered: typeof placed = [];
    const left = [...placed];
    while (left.length > 0) {
      const origin = from;
      const index = origin
        ? left.reduce(
            (best, s, i) =>
              manhattan(origin, s.point) < manhattan(origin, left[best].point) ? i : best,
            0,
          )
        : 0;
      const [stop] = left.splice(index, 1);
      ordered.push(stop);
      from = stop.point;
    }

    // shortcut: path luôn null (mock nối thẳng); BE thật trả đường vòng kệ
    const stops = [
      ...ordered.map(({ code, point }) => ({ locationCode: code, ...point, path: null })),
      ...unplaced.map((code) => ({ locationCode: code, x: null, y: null, path: null })),
    ].map((stop, i) => ({
      sequence: i + 1,
      ...stop,
      lineIds: byCode.get(stop.locationCode) ?? [],
    }));
    return beOk(stops);
  });
}
