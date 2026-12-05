/**
 * Mock đặt xe hàng loạt từ file (BE `WaybillImportController`; docs 09 §4.4; 04/12/2026): mỗi dòng của file mẫu là MỘT LẦN ĐẶT
 * XE (mã chuyến, biển số, tài xế, SĐT, giá chưa VAT) và hệ thống tự cấp mã vận đơn — không còn cột mã vận đơn, không còn
 * `PUT /loads/{id}/waybill` hay lịch sử mã. Mã lỗi đúng BE: 400 VALIDATION_FAILED, WAYBILL_IMPORT_INVALID_FILE.
 */

import { applyBooking } from "./mock-dispatch-booking";
import { freightMock, recordAgreedPrice } from "./mock-freight-store";
import { fail, ok } from "./mock-route-utils";

import type { DispatchState, MockLoad } from "./mock-dispatch-store";
import type { MockResponseShape } from "./mock-route-utils";

/* ── Nhập file ───────────────────────────────────────────────────────── */

const HEADINGS = [
  "Mã chuyến",
  "Biển số",
  "Tên tài xế",
  "Điện thoại tài xế",
  "Giá đã thoả thuận (đồng chưa VAT)",
];
export const IMPORT_TEMPLATE = `\uFEFF${HEADINGS.join(",")}\n`;

/** Giá VND nguyên, có hoặc không dấu phân cách hàng nghìn, tối đa 13 chữ số (BE `WaybillImportCheck.price`). */
const PRICE = /^(\d{1,13}|\d{1,3}([.,]\d{3}){1,4})$/;
const priceOf = (cell: string): number | null =>
  PRICE.test(cell) ? Number(cell.replace(/[.,]/g, "")) : null;

interface ImportLine {
  line: number;
  loadCode: string | null;
  waybillNo: string | null;
  vehiclePlate: string | null;
  driverName: string | null;
  driverPhone: string | null;
  agreedPrice: string | null;
  loadId: string | null;
  outcome: "NEW" | "OVERWRITE" | "SAME" | "ERROR";
  problem: string | null;
}

/** Đọc nội dung file: `File.text()` của trình duyệt; jsdom (test) chưa có thì qua `FileReader`. */
export async function readFileText(file: Blob): Promise<string> {
  if (typeof file.text === "function") return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

/** Tách dòng theo dấu phân cách nhiều dòng nhất (`;` / tab / `,` — như BE `WaybillImportFile`); dòng đầu là tiêu đề. */
function rowsOf(content: string): string[][] | null {
  const lines = content
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .map((raw, index) => ({ raw, line: index + 1 }));
  const data = lines.slice(1).filter(({ raw }) => raw.trim() !== "");
  if (lines.length < 2 || data.length === 0 || data.length > 1000) return null;
  const delimiter =
    [";", "\t", ","].sort(
      (a, b) =>
        data.filter(({ raw }) => raw.includes(b)).length -
        data.filter(({ raw }) => raw.includes(a)).length,
    )[0] ?? ",";
  return data.map(({ raw, line }) => [String(line), ...raw.split(delimiter).map((c) => c.trim())]);
}

/** Dòng đã đọc: phần kiểm riêng của từng dòng (BE `WaybillImportCheck.early`) trước khi nhìn các dòng khác. */
interface ReadRow {
  row: ImportLine;
  load: MockLoad | undefined;
  early: string | null;
}

function readRow(state: DispatchState, cells: string[]): ReadRow {
  const [line, loadCode, plate, driver, phone, price] = cells;
  const row: ImportLine = {
    line: Number(line),
    loadCode: loadCode || null,
    waybillNo: null,
    vehiclePlate: plate || null,
    driverName: driver || null,
    driverPhone: phone || null,
    agreedPrice: price || null,
    loadId: null,
    outcome: "ERROR",
    problem: null,
  };
  const load = loadCode ? [...state.loads.values()].find((l) => l.code === loadCode) : undefined;
  row.loadId = load?.loadId ?? null;
  row.waybillNo = load?.waybillNo ?? null;
  let early: string | null = null;
  if (!loadCode || !plate || !driver || !phone || !price) early = "MISSING_FIELDS";
  else if (plate.length > 20 || driver.length > 120 || phone.length > 32)
    early = "INVALID_VEHICLE_DETAILS";
  else if (priceOf(price) === null) early = "INVALID_PRICE";
  else if (!load) early = "LOAD_NOT_FOUND";
  return { row, load, early };
}

/** Giá đã lưu của chuyến (mock lưu ở kho giá đặt xe). */
const bookedPriceOf = (load: MockLoad): number | undefined =>
  freightMock.booked.get(load.loadId)?.bookedPrice;

/**
 * Kiểm một dòng theo đúng thứ tự BE `WaybillImportCheck.verdict`. Dòng lặp (cùng chuyến) bị đánh lỗi Ở MỌI DÒNG LẶP, kể cả dòng
 * đầu — BE đếm trên cả file trước khi phán từng dòng. Chuyến PLANNED → NEW; đã đặt xe → SAME (cùng biển số, tài xế, SĐT, giá)
 * hoặc OVERWRITE (chỉ áp khi được xác nhận ở lần nhập).
 */
function verdict(
  { row, load, early }: ReadRow,
  perLoad: Map<string, number>,
  confirmed: ReadonlySet<number> | null,
): ImportLine {
  const reject = (problem: string): ImportLine => ({ ...row, outcome: "ERROR", problem });
  if (early || !load) return reject(early ?? "MISSING_FIELDS");
  if ((perLoad.get(load.loadId) ?? 0) > 1) return reject("LOAD_REPEATED");
  if (load.status === "CANCELLED") return reject("LOAD_CANCELLED");
  if (load.status === "DISPATCHED") return reject("LOAD_LEFT");
  if (load.status === "LOADING") return reject("LOAD_LOADING");
  const price = priceOf(row.agreedPrice ?? "");
  const same =
    row.vehiclePlate === load.vehiclePlate &&
    row.driverName === load.driverName &&
    row.driverPhone === load.driverPhone &&
    bookedPriceOf(load) === price;
  const outcome = load.status === "PLANNED" ? "NEW" : same ? "SAME" : "OVERWRITE";
  if (outcome === "OVERWRITE" && confirmed && !confirmed.has(row.line))
    return reject("OVERWRITE_NOT_CONFIRMED");
  return { ...row, outcome };
}

export async function checkImport(
  state: DispatchState,
  file: Blob | null,
  confirmed: ReadonlySet<number> | null = null,
): Promise<{ lines: ImportLine[] } | MockResponseShape> {
  const invalid = () =>
    fail(
      400,
      "WAYBILL_IMPORT_INVALID_FILE",
      "This file cannot be read as the vehicle booking import template",
    );
  if (!file || file.size === 0 || file.size > 1024 * 1024) return invalid();
  const rows = rowsOf(await readFileText(file));
  if (!rows) return invalid();
  const read = rows.map((cells) => readRow(state, cells));
  const perLoad = new Map<string, number>();
  for (const { load, early } of read) {
    if (early || !load) continue;
    perLoad.set(load.loadId, (perLoad.get(load.loadId) ?? 0) + 1);
  }
  return { lines: read.map((entry) => verdict(entry, perLoad, confirmed)) };
}

const summary = (lines: ImportLine[], applied: number) => ({
  rowsTotal: lines.length,
  rowsApplied: applied,
  rowsRejected: lines.filter((l) => l.outcome === "ERROR").length,
});

/** Xem trước: không ghi gì; `rowsApplied` = số dòng hợp lệ (mới, không đổi, sẽ ghi đè) — BE `Verdict.applies()` = không lỗi. */
export function previewResponse(lines: ImportLine[], fileName: string): MockResponseShape {
  return ok({
    fileName,
    ...summary(lines, lines.filter((l) => l.outcome !== "ERROR").length),
    lines,
  });
}

/**
 * Nhập file: đặt xe các dòng mới và các dòng ghi đè được xác nhận (BR-25) — dòng ghi đè chưa xác nhận → OVERWRITE_NOT_CONFIRMED;
 * mã vận đơn hệ thống cấp cho từng chuyến vừa đặt hiện ở `waybillNo` của dòng.
 */
export function applyImport(
  state: DispatchState,
  lines: ImportLine[],
  fileName: string,
): MockResponseShape {
  let applied = 0;
  const result = lines.map((line): ImportLine => {
    const load = line.loadId ? state.loads.get(line.loadId) : undefined;
    if (!load || line.outcome === "ERROR" || line.outcome === "SAME") return line;
    const price = recordAgreedPrice(load, priceOf(line.agreedPrice ?? ""));
    if ("refusal" in price) return { ...line, outcome: "ERROR", problem: "INVALID_PRICE" };
    applyBooking(state, load, {
      vehiclePlate: line.vehiclePlate ?? "",
      driverName: line.driverName ?? "",
      driverPhone: line.driverPhone ?? "",
      note: load.bookingNote,
    });
    applied += 1;
    return { ...line, waybillNo: load.waybillNo };
  });
  return ok(
    {
      importId: `imp-${Date.now()}`,
      fileName,
      uploadedAt: new Date().toISOString(),
      ...summary(result, applied),
      lines: result,
    },
    201,
  );
}
