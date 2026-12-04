/**
 * Mock mã vận đơn do hệ thống cấp (BE `WaybillNumber`, NC-2, 04/12/2026): `<COMPANY>-<mã kho>-<YYMMDD>-<số thứ tự 3 chữ số
 * trong ngày của kho>-<số kiểm tra Luhn>`, ví dụ `SFC-HN-261204-007-4`. Số kiểm tra là chữ số Luhn của dãy số ngày + số thứ
 * tự (không gồm công ty và mã kho). Mã của chuyến cũ giữ nguyên dạng cũ nên chỉ mã ĐÚNG DẠNG mới bị kiểm số kiểm tra.
 */

import type { DispatchState } from "./mock-dispatch-store";

export const WAYBILL_COMPANY = "SFC";

const SHAPE = /^([A-Z0-9]{1,10})-([A-Z0-9]{1,10})-(\d{6})-(\d{3,})-(\d)$/;

/** Chữ số Luhn của các chữ số trong `text` (chữ số ngoài cùng bên phải nhân đôi trước). */
export function luhnDigit(text: string): number {
  let sum = 0;
  let doubled = true;
  for (const char of [...text].reverse()) {
    if (char < "0" || char > "9") continue;
    let digit = Number(char);
    if (doubled) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    doubled = !doubled;
  }
  return (10 - (sum % 10)) % 10;
}

/** `YYMMDD` của ngày Việt Nam (UTC+7) chứa `at`. */
export function vietnamDay(at: Date): string {
  const local = new Date(at.getTime() + 7 * 3_600_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(local.getUTCFullYear() % 100)}${pad(local.getUTCMonth() + 1)}${pad(local.getUTCDate())}`;
}

export function makeWaybill(prefix: string, day: string, sequence: number): string {
  const seq = String(sequence).padStart(3, "0");
  return `${WAYBILL_COMPANY}-${prefix}-${day}-${seq}-${luhnDigit(day + seq)}`;
}

/** Mã đúng dạng của hệ thống nhưng sai số kiểm tra → BE 400 `WAYBILL_CHECK_DIGIT_INVALID` khi tìm theo mã. */
export function hasWrongCheckDigit(text: string): boolean {
  const match = SHAPE.exec(text.trim().toUpperCase());
  if (!match) return false;
  const [, , , day = "", seq = "", digit = ""] = match;
  return luhnDigit(day + seq) !== Number(digit);
}

/** Tiền tố kho của mã vận đơn: mã kho bỏ ký tự lạ, tối đa 10; kho không có mã thì `WH`. */
export function warehousePrefix(state: DispatchState, warehouseId: string): string {
  const code = state.warehouseNames.get(warehouseId)?.code ?? "";
  return (
    code
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 10) || "WH"
  );
}

/** Số thứ tự kế tiếp của kho trong ngày (bộ đếm không lùi, như BE `waybill_counter`) → mã vận đơn mới. */
export function nextWaybill(state: DispatchState, warehouseId: string, at = new Date()): string {
  const prefix = warehousePrefix(state, warehouseId);
  const day = vietnamDay(at);
  const key = `${warehouseId}|${day}`;
  const sequence = (state.waybillCounters.get(key) ?? 0) + 1;
  state.waybillCounters.set(key, sequence);
  return makeWaybill(prefix, day, sequence);
}
