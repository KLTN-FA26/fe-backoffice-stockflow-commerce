/**
 * Hạn giao của một đợt (kế hoạch 2 §B, 04/12): Sale nhập một ngày X, BE lưu `windowStart = windowEnd = X` → "Chậm nhất
 * dd/MM/yyyy". Dữ liệu cũ có khoảng ngày thật vẫn ghi khoảng "dd/MM/yyyy – dd/MM/yyyy".
 */

import {
  DELIVERY_DEADLINE_LABELS,
  DESIRED_DELIVERY_LABELS,
} from "@/constants/labels-contract-drafting";

/** Ngày ISO `YYYY-MM-DD` (hoặc có giờ) → dd/MM/yyyy, đọc thẳng từ chuỗi nên không lệch múi giờ; thiếu → "…". */
function isoDay(iso: string | null | undefined): string {
  const match = iso ? /^(\d{4})-(\d{2})-(\d{2})/.exec(iso) : null;
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "…";
}

/**
 * "Chậm nhất 09/12/2026" khi hai ngày trùng; "01/12/2026 – 05/12/2026" khi là khoảng thật; thiếu một đầu thì "…" ở đầu
 * đó như trước.
 */
export function formatDeliveryWindow(
  start: string | null | undefined,
  end: string | null | undefined,
): string {
  const from = start?.slice(0, 10) || null;
  const to = end?.slice(0, 10) || null;
  if (from && to && from === to) return DELIVERY_DEADLINE_LABELS.latest(isoDay(from));
  return `${isoDay(from)} – ${isoDay(to)}`;
}

/** Cửa sổ là một ngày (giao chậm nhất ngày X), không phải khoảng của dữ liệu cũ. */
export function isSingleDayWindow(
  start: string | null | undefined,
  end: string | null | undefined,
): boolean {
  return !start || !end || start.slice(0, 10) === end.slice(0, 10);
}

/**
 * Ngày khách muốn giao khi xin báo giá (kế hoạch 2 §C): nhiều ngày → "Khách muốn giao N đợt: d1, d2"; một ngày (hoặc BE cũ
 * chỉ có `desiredDeliveryDate`) → ngày đó; không có → null.
 */
export function formatDesiredDelivery(
  dates: readonly string[] | null | undefined,
  single?: string | null,
): string | null {
  const list = dates ?? [];
  if (list.length > 1) return DESIRED_DELIVERY_LABELS.summary(list.length, list.map(isoDay));
  const day = list[0] ?? single;
  return day ? isoDay(day) : null;
}
