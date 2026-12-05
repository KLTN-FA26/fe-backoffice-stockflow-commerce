/**
 * Dòng lấy hàng — selector thuần (không side effect), dùng cho bảng dòng, card xác nhận và chặn hoàn tất.
 */

import { PICK_LINE_LABELS, PICK_LINE_STATUS, PICK_STATUS, PUT_BACK_LABELS } from "@/constants";

import { textIncludes } from "@/lib/text-match";

import type { PickStatus } from "@/constants";
import type { WarehouseLocation } from "@/lib/references/warehouse-locations";
import type { FulfillmentTask, PickLine } from "./types";

/** Một lựa chọn của combobox mã (vị trí). */
export interface CodeOption {
  value: string;
  label: string;
  hint?: string;
}

const isCancelled = (line: Pick<PickLine, "status">) => line.status === PICK_LINE_STATUS.CANCELLED;
/** Thùng đã rời bin: `Picked` (đã trừ tồn) hoặc `Staged` (đã về khu chờ xuất, chưa trừ — docs 07 §5.2). */
const isTaken = (line: Pick<PickLine, "status">) =>
  line.status === PICK_LINE_STATUS.PICKED || line.status === PICK_LINE_STATUS.STAGED;

/**
 * Thứ tự đi lấy: mã vị trí rồi SKU (docs 07 §4.1 bước 2, §6), cuối cùng `sequenceNo` để ổn định. Dòng thêm sau khi
 * phân bổ lại / lấy bổ sung được BE đánh số tiếp ở cuối nên không tự nằm đúng chỗ theo lộ trình.
 */
export function byWalkingOrder(
  a: Pick<PickLine, "locationCode" | "sku" | "sequenceNo">,
  b: Pick<PickLine, "locationCode" | "sku" | "sequenceNo">,
): number {
  return (
    a.locationCode.localeCompare(b.locationCode, "en") ||
    a.sku.localeCompare(b.sku, "en") ||
    a.sequenceNo - b.sequenceNo
  );
}

/** Tiến độ: dòng huỷ (dòng thiếu đã được phân bổ lại) không tính vào tổng; thùng đã về khu chờ xuất tính là đã lấy. */
export function pickProgress(lines: readonly PickLine[]): { picked: number; total: number } {
  return {
    picked: lines.filter(isTaken).length,
    total: lines.filter((line) => !isCancelled(line)).length,
  };
}

/** Dòng `Open` kế tiếp theo lộ trình (mã vị trí rồi SKU — `byWalkingOrder`). */
export function nextOpenLine(lines: readonly PickLine[]): PickLine | undefined {
  return [...lines].filter((line) => line.status === PICK_LINE_STATUS.OPEN).sort(byWalkingOrder)[0];
}

/**
 * Task đang lấy hàng mà chưa có dòng dù đơn còn dòng hàng sẵn: task bắt đầu trước khi BE có dòng lấy hàng.
 * BE `requireAllPicked` từ chối hoàn tất (409 PICK_LINES_INCOMPLETE) và chỉ lập dòng khi gọi lại picking-start
 * (`FulfillmentServiceImpl#startPicking` → `planLines`, task đang PICKING được trả nguyên trạng).
 */
export function needsLinePlanning(
  task: Pick<FulfillmentTask, "pickStatus" | "lines">,
  lines: readonly PickLine[],
): boolean {
  return (
    task.pickStatus === PICK_STATUS.PICKING &&
    lines.length === 0 &&
    (task.lines ?? []).some((line) => !line.printLine)
  );
}

/**
 * Đủ dòng để hoàn tất lấy hàng (BE `PickList.requireAllPicked`, docs 07 §4.2 bước 6: mọi dòng PICKED — hoặc STAGED
 * với task đích STAGING — hoặc CANCELLED, hoặc PUT_BACK, không thì 409 PICK_LINES_INCOMPLETE). Dòng CANCELLED là dòng
 * thiếu đã phân bổ lại (dòng mới tính thay); dòng PUT_BACK đã lấy rồi thùng bị loại ở trạm kiểm (hư hỏng → khu cách ly,
 * hoặc phần còn lại đã đóng → về bin), thùng bù lấy qua lấy bổ sung tính thay. Task không có dòng coi như đủ, trừ khi
 * còn phải lập dòng (`needsLinePlanning`).
 */
export function linesComplete(
  lines: readonly PickLine[],
  task?: Pick<FulfillmentTask, "pickStatus" | "lines">,
): boolean {
  if (task && needsLinePlanning(task, lines)) return false;
  return lines.every(
    (line) => isTaken(line) || isCancelled(line) || line.status === PICK_LINE_STATUS.PUT_BACK,
  );
}

export function openLineCount(lines: readonly PickLine[]): number {
  return lines.filter((line) => line.status === PICK_LINE_STATUS.OPEN).length;
}

/** Dòng báo thiếu chưa được phân bổ lại — đơn đang tạm giữ vì các dòng này. */
export function shortLineCount(lines: readonly PickLine[]): number {
  return lines.filter((line) => line.status === PICK_LINE_STATUS.SHORT).length;
}

/**
 * Vì sao chưa hoàn tất lấy hàng được (thay cho nút Hoàn tất): không tải được dòng → nhắc thử lại; còn dòng mở;
 * còn dòng thiếu chờ phân bổ lại. Đủ dòng / chưa có dữ liệu → không có lý do.
 */
export function pickIncompleteReason(
  lines: readonly PickLine[] | undefined,
  loadFailed: boolean,
  task?: Pick<FulfillmentTask, "pickStatus" | "lines">,
): string | undefined {
  if (loadFailed) return PICK_LINE_LABELS.linesUnavailable;
  if (lines && task && needsLinePlanning(task, lines)) return PICK_LINE_LABELS.planLinesFirst;
  if (!lines || linesComplete(lines)) return undefined;
  const open = openLineCount(lines);
  return open > 0
    ? PICK_LINE_LABELS.openLeft(open)
    : PICK_LINE_LABELS.shortLeft(shortLineCount(lines));
}

/** Đơn huỷ sau khi đã lấy: các dòng `Picked` / `Staged` đang chờ trả về kệ (docs 07 BR-05, §4.5 bước 13). */
export function awaitingPutBackCount(
  task: { pickStatus: PickStatus },
  lines: readonly PickLine[],
): number {
  return task.pickStatus === PICK_STATUS.CANCELLED ? lines.filter(isTaken).length : 0;
}

/**
 * Vị trí trả hàng: bình thường chỉ bin đang dùng được của kho task — BE `PickList.putBack` từ chối khu chứa khác, bin
 * bị khoá và vị trí kho khác (PUT_BACK_LOCATION_INVALID). Thùng hư hỏng bị loại ở trạm kiểm (`quarantine`, docs 08
 * §4.2 bước 4) thì ngược lại: chỉ khu `QUARANTINE` đang dùng được, không phải bin. Thêm khu tạm `OVERFLOW` — BE gửi
 * `overflowLocationCodes` của dòng, chỉ có khi không bin nào của kho vừa thùng (docs 07 BR-12, 05 BR-13).
 */
export function putBackLocationOptions(
  locations: readonly WarehouseLocation[] | undefined,
  quarantine = false,
  overflow: readonly string[] = [],
): CodeOption[] {
  const places = (locations ?? [])
    .filter((location) =>
      quarantine
        ? location.kind === "AREA" && location.areaType === "QUARANTINE" && location.usable
        : location.kind === "BIN" && location.usable,
    )
    .map((location) => ({ value: location.locationCode, label: location.locationCode }));
  if (quarantine) return places;
  const known = new Set(places.map((option) => option.value));
  const tempAreas = overflow
    .filter((code) => !known.has(code))
    .map((code) => ({ value: code, label: code, hint: PUT_BACK_LABELS.overflowOption }));
  return [...places, ...tempAreas];
}

/**
 * Mặc định cho ô vị trí trả: bin đã lấy ra nếu bin đó vẫn dùng được; thùng cách ly mà kho chỉ có một khu cách ly thì
 * khu đó; thùng không bin nào vừa mà kho chỉ có một khu tạm thì khu đó; không thì để người dùng chọn.
 */
export function defaultPutBackLocation(
  fromLocationCode: string,
  locations: readonly WarehouseLocation[] | undefined,
  quarantine = false,
  overflow: readonly string[] = [],
): string {
  if (quarantine) {
    const options = putBackLocationOptions(locations, true);
    return options.length === 1 ? (options[0]?.value ?? "") : "";
  }
  if (overflow.length === 1) return overflow[0] ?? "";
  const options = putBackLocationOptions(locations);
  return options.some((option) => option.value === fromLocationCode) ? fromLocationCode : "";
}

/** Khu chờ xuất đang dùng được của kho — các lựa chọn cho đích STAGING khi tạo task (docs 07 §4.1 bước 2). */
export function stagingAreaOptions(
  locations: readonly WarehouseLocation[] | undefined,
): CodeOption[] {
  return (locations ?? [])
    .filter(
      (location) => location.kind === "AREA" && location.areaType === "STAGING" && location.usable,
    )
    .map((location) => ({ value: location.locationCode, label: location.locationCode }));
}

/**
 * Mã quét khớp mã vị trí / LPN của dòng — cắt khoảng trắng, không phân biệt hoa thường: đúng cách BE so (BE `PickList#sameCode`
 * — mã vị trí và LPN lưu chữ hoa, máy quét hay bàn phím gửi chữ nào cũng được). FE chỉ so để báo sai ngay tại ô quét; BE
 * vẫn kiểm lại khi xác nhận.
 */
export function sameScannedCode(scanned: string, expected: string): boolean {
  return scanned.trim().toUpperCase() === expected.trim().toUpperCase();
}

/** Lọc trên header bảng dòng lấy hàng — BE `/pick-lines` không có tham số lọc, nên lọc FE trên các dòng đã tải hết. */
export type PickLineFilters = {
  location: string;
  lpn: string;
  skus: readonly string[];
  statuses: readonly string[];
};

/** Vị trí / LPN: chứa chuỗi (bỏ dấu, không phân biệt hoa thường); SKU / trạng thái: thuộc các giá trị đã chọn. */
export function filterPickLines(lines: readonly PickLine[], f: PickLineFilters): PickLine[] {
  return lines.filter(
    (line) =>
      textIncludes(line.locationCode, f.location) &&
      textIncludes(line.lpn, f.lpn) &&
      (f.skus.length === 0 || f.skus.includes(line.sku)) &&
      (f.statuses.length === 0 || f.statuses.includes(line.status)),
  );
}

/** Thùng đã lấy (đã rời bin: `Picked` / `Staged`), mới lấy nhất trước — bảng "Thùng đã lấy" dưới lộ trình. */
export function takenLines(lines: readonly PickLine[]): PickLine[] {
  return lines
    .filter(isTaken)
    .sort(
      (a, b) => (b.pickedAt ?? "").localeCompare(a.pickedAt ?? "") || b.sequenceNo - a.sequenceNo,
    );
}

/** Mặc định của bảng lấy hàng: dòng còn chờ lấy (Open) lên đầu, còn lại giữ nguyên thứ tự (sort ổn định). */
export function openLinesFirst(lines: readonly PickLine[]): PickLine[] {
  const rank = (line: PickLine) => (line.status === PICK_LINE_STATUS.OPEN ? 0 : 1);
  return [...lines].sort((a, b) => rank(a) - rank(b));
}
