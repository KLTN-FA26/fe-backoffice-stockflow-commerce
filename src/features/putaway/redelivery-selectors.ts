/**
 * WF-05 giao lại (chốt 2026-12-02) — hàm thuần cho màn lập chuyến (đơn tạm giữ + panel LPN) và màn thực hiện cất hàng
 * (danh sách LPN chọn ô kệ). Không side effect.
 */

import {
  HELD_CARTON_STATE,
  PUTAWAY_EXECUTE_LABELS,
  PUTAWAY_ROW_STATES,
  PUTAWAY_TRIP_ITEM_STATUS,
} from "@/constants";
import { REPORT_ORDER_STATUS_TO_FE } from "@/constants/reporting";
import { formatDecimal } from "@/lib/format";

import type {
  BinOption,
  CartonBinOptions,
  HeldOrder,
  PutawayTrip,
  PutawayTripCarton,
} from "./types";

/** Thể tích hiển thị — m³, tối đa 3 chữ số lẻ (đơn vị BE, docs 06 BR-01). */
export function formatM3(value: number | null | undefined): string | null {
  return value === null || value === undefined ? null : formatDecimal(value, 3);
}

/** Tiến độ quét của một đơn trong panel: đã quét vào chuyến này / tổng thùng quét được (đủ điều kiện + đã quét). */
export function heldOrderProgress(order: Pick<HeldOrder, "eligible" | "onThisTrip">) {
  return { scanned: order.onThisTrip, total: order.eligible + order.onThisTrip };
}

/** LPN của đơn còn quét được vào chuyến — "Quét tất cả" chỉ gửi những thùng này (bỏ thùng đã quét, thùng chuyến khác). */
export function lpnsToScan(order: Pick<HeldOrder, "cartons">): string[] {
  return order.cartons.filter((c) => c.state === HELD_CARTON_STATE.ELIGIBLE).map((c) => c.lpn);
}

/** Thùng còn trên xe, theo thứ tự xếp — những thùng "Cất toàn bộ" sẽ xử lý (bỏ thùng đã cất). */
export function cartonsToPutAway(trip: Pick<PutawayTrip, "cartons">): PutawayTripCarton[] {
  return trip.cartons.filter((c) => c.status === PUTAWAY_TRIP_ITEM_STATUS.ON_CART);
}

/** Ô kệ chọn được của một thùng (theo task), rỗng khi BE chưa trả. */
export function optionsOf(
  all: readonly CartonBinOptions[] | undefined,
  carton: Pick<PutawayTripCarton, "putawayTaskId">,
): CartonBinOptions | undefined {
  return all?.find((o) => o.putawayTaskId === carton.putawayTaskId);
}

/**
 * Ô kệ đang chọn của dòng: ô kệ BE đã gán (gợi ý mặc định lúc bắt đầu đi, hoặc ô kệ người dùng vừa chọn — BE giữ chỗ
 * ở đó), không thì ô kệ xếp hạng đầu. Null khi không có ô kệ hợp lệ nào → khoá "Cất hàng".
 */
export function chosenBin(
  carton: Pick<PutawayTripCarton, "assignedLocationCode">,
  options: CartonBinOptions | undefined,
): BinOption | null {
  const list = options?.options ?? [];
  const assigned = carton.assignedLocationCode ?? options?.assignedLocationCode ?? null;
  return list.find((o) => o.locationCode === assigned) ?? list[0] ?? null;
}

/** Nhãn một ô kệ trong dropdown: mã + sức chứa còn lại (m³) khi BE biết. */
export function binOptionLabel(option: BinOption): string {
  const free = formatM3(option.freeVolumeM3);
  if (option.reason === "OVERFLOW")
    return `${option.locationCode} · ${PUTAWAY_EXECUTE_LABELS.overflow}`;
  return free ? PUTAWAY_EXECUTE_LABELS.optionLabel(option.locationCode, free) : option.locationCode;
}

export type PutawayRowState = keyof typeof PUTAWAY_ROW_STATES;

/**
 * Trạng thái hiển thị của một dòng: đang gửi → PROCESSING; BE đã xác nhận cất → PLACED (không bao giờ đánh dấu trước
 * khi BE trả lời); lần cất gần nhất lỗi → FAILED; trả về hàng chờ (chuyến đóng sớm) → RETURNED; còn lại WAITING.
 */
export function putawayRowState(
  carton: Pick<PutawayTripCarton, "status">,
  local: { processing: boolean; error: string | null },
): PutawayRowState {
  if (carton.status === PUTAWAY_TRIP_ITEM_STATUS.PLACED) return "PLACED";
  if (carton.status === PUTAWAY_TRIP_ITEM_STATUS.RETURNED) return "RETURNED";
  if (local.processing) return "PROCESSING";
  if (local.error) return "FAILED";
  return "WAITING";
}

/** Mã trạng thái đơn của BE (`ON_HOLD`) → mã hiển thị chung (`On Hold`) để `StatusDot` lấy nhãn + tone. */
export function orderStatusDisplay(code: string): string {
  const known: Readonly<Record<string, string>> = REPORT_ORDER_STATUS_TO_FE;
  return known[code] ?? code;
}
