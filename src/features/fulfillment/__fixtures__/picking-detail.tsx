/**
 * Render màn chi tiết lấy hàng với một "server" giả trong bộ nhớ: task + dòng lấy hàng đổi theo POST
 * (bắt đầu / hoàn tất, xác nhận dòng, báo thiếu, phân bổ lại) và GET sau invalidate đọc lại — như BE.
 */

import { screen } from "@testing-library/react";

import { PICK_LINE_LABELS } from "@/constants";

import { PickingDetail } from "../components/PickingDetail";
import { apiPickLines } from "./pick-lines";
import { mockFulfillmentApi, renderFulfillmentScreen, scanCode } from "./render";
import { PICKER_ID, TASK_ID, WAREHOUSE_ID, bePage } from "./task";

import type { PickRouteMapSlot } from "../components/picking/PickRouteSection";
import type { FulfillmentTaskApiDto, PickLineApiDto } from "../types";
import type { RouteHandler, TestIdentity } from "./render";

export const TASK_PATH = `/fulfillment/tasks/${TASK_ID}`;
export const linePath = (lineId: string, action: "confirmation" | "short" | "reallocation") =>
  `${TASK_PATH}/pick-lines/${lineId}/${action}`;
/** Bin mà dòng phân bổ lại được chuyển tới trong server giả. */
export const REALLOCATED_BIN = "HN-B01-01-01-A";

export interface PickingDetailOptions {
  userId?: string;
  /** Dòng lấy hàng "trên server". */
  lines?: PickLineApiDto[];
  /** Thay xử lý mặc định của từng thao tác (ném lỗi, treo…). */
  confirm?: RouteHandler;
  short?: RouteHandler;
  reallocate?: RouteHandler;
  layout?: RouteHandler;
  /** Thay xử lý mặc định của `POST …/dispatch-transfer` (vd 409 PICK_ORDER_ON_HOLD). */
  dispatch?: RouteHandler;
  /** Thay GET …/pick-lines (vd ném lỗi tải). */
  pickLines?: RouteHandler;
  /** Thay GET …/route (lộ trình lấy hàng). Mặc định: một điểm dừng mỗi vị trí còn dòng OPEN, theo mã vị trí. */
  route?: RouteHandler;
  /** Bản đồ lộ trình do trang ghép vào; vắng thì chỉ có danh sách điểm dừng. */
  routeMap?: PickRouteMapSlot;
  /** URL ban đầu (nuqs) — vd `WALK_ALL` để vào thẳng màn đi lượt. */
  searchParams?: string;
}

/** Lượt "lấy tất cả" — màn đi lượt (lộ trình + hộp quét theo bin), không qua bảng chọn thùng. */
export const WALK_ALL = "?walkAll=true";

/**
 * Mở hộp quét của một bin bằng điểm dừng trong danh sách lộ trình (test không ghép bản đồ nên danh sách hiện đủ). Vị
 * trí chưa nhận — hộp vẫn bắt quét tem bin. Trả hộp thoại.
 */
export async function openStop(user: { click: (el: Element) => Promise<void> }, location: string) {
  await user.click(await screen.findByRole("button", { name: new RegExp(`— ${location}$`) }));
  return screen.findByRole("dialog");
}

/**
 * Quét LPN ở ô quét của màn đi lượt (PICK-LPN-0303) — xác nhận thùng đó ngay, không mở hộp, không quét vị trí. Máy quét
 * gõ mã rồi Enter.
 */
export async function scanWalkLpn(
  user: { type: (el: Element, text: string) => Promise<void> },
  lpn: string,
) {
  await scanCode(user, PICK_LINE_LABELS.walkScan.label, lpn);
}

/** Lộ trình như BE #522: gom dòng OPEN theo vị trí; toạ độ giả theo thứ tự, không có đường đi. */
export function routeOf(lines: readonly PickLineApiDto[]) {
  const byCode = new Map<string, string[]>();
  for (const line of lines.filter((l) => l.status === "OPEN")) {
    byCode.set(line.locationCode, [...(byCode.get(line.locationCode) ?? []), line.lineId]);
  }
  return [...byCode.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([locationCode, lineIds], i) => ({
      sequence: i + 1,
      locationCode,
      x: i * 2,
      y: 1,
      path: null,
      lineIds,
    }));
}

const reasonOf = (body: unknown): PickLineApiDto["shortReason"] =>
  body && typeof body === "object" && "reason" in body && body.reason === "DAMAGED"
    ? "DAMAGED"
    : "NOT_FOUND";

export function renderPickingDetail(
  identity: TestIdentity,
  initial: FulfillmentTaskApiDto,
  options: PickingDetailOptions | string = {},
) {
  const opts: PickingDetailOptions = typeof options === "string" ? { userId: options } : options;
  let task = initial;
  let lines = opts.lines ?? apiPickLines();
  const update = (lineId: string, patch: (line: PickLineApiDto) => PickLineApiDto) => {
    lines = lines.map((line) => (line.lineId === lineId ? patch(line) : line));
    return lines.find((line) => line.lineId === lineId);
  };
  // Đích STAGING: thùng về khu chờ xuất (STAGED, chưa trừ tồn); DISPATCH: PICKED
  const confirm = (lineId: string) => () =>
    update(lineId, (l) => ({
      ...l,
      status: task.destination === "STAGING" ? "STAGED" : "PICKED",
      pickedQty: l.allocatedQty,
      ...(task.destination === "STAGING" ? { stagedLocationCode: task.stagingLocationCode } : {}),
    }));
  const short = (lineId: string) => (_: unknown, body: unknown) =>
    update(lineId, (l) => ({
      ...l,
      status: "SHORT",
      shortQty: l.allocatedQty,
      shortReason: reasonOf(body),
    }));
  const reallocate = (lineId: string) => () => {
    const old = update(lineId, (l) => ({ ...l, status: "CANCELLED" }));
    if (!old) return [];
    const fresh: PickLineApiDto = {
      ...old,
      lineId: `${old.lineId}-r`,
      sequenceNo: Math.max(...lines.map((l) => l.sequenceNo)) + 1,
      locationCode: REALLOCATED_BIN,
      status: "OPEN",
      shortQty: 0,
    };
    lines = [...lines, fresh];
    return [fresh];
  };
  const lineRoutes = Object.fromEntries(
    lines.flatMap((line) => [
      [linePath(line.lineId, "confirmation"), opts.confirm ?? confirm(line.lineId)],
      [linePath(line.lineId, "short"), opts.short ?? short(line.lineId)],
      [linePath(line.lineId, "reallocation"), opts.reallocate ?? reallocate(line.lineId)],
    ]),
  );
  const spies = mockFulfillmentApi(
    identity,
    {
      [TASK_PATH]: () => task,
      [`${TASK_PATH}/pick-lines`]: opts.pickLines ?? (() => bePage(lines, 0, 200)),
      [`${TASK_PATH}/route`]: opts.route ?? (() => routeOf(lines)),
      [`/warehouses/${WAREHOUSE_ID}/layout`]:
        opts.layout ??
        (() => ({
          shelves: [
            {
              levels: [
                { bins: lines.map((l) => ({ locationCode: l.locationCode, usable: true })) },
              ],
            },
          ],
          areas: [{ locationCode: "HN-STAGE-01", usable: true, type: "STAGING" }],
        })),
    },
    {
      [`${TASK_PATH}/picking-start`]: () => (task = { ...task, pickStatus: "PICKING" }),
      [`${TASK_PATH}/picking-completion`]: () =>
        (task = { ...task, pickStatus: task.destination === "STAGING" ? "STAGED" : "PICKED" }),
      [`${TASK_PATH}/dispatch-transfer`]:
        opts.dispatch ?? (() => (task = { ...task, pickStatus: "PICKED" })),
      ...lineRoutes,
    },
    {
      // Đổi đích khi task còn Pending (BE `PUT …/destination`)
      [`${TASK_PATH}/destination`]: (_: unknown, body: unknown) =>
        (task = {
          ...task,
          ...(body as Pick<FulfillmentTaskApiDto, "destination" | "stagingLocationCode">),
        }),
    },
  );
  renderFulfillmentScreen(
    <PickingDetail id={TASK_ID} routeMap={opts.routeMap} />,
    opts.userId ?? PICKER_ID,
    opts.searchParams ?? "",
  );
  return spies;
}
