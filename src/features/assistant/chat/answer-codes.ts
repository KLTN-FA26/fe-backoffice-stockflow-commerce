/**
 * Mã trong câu trả lời → link tới màn tương ứng, và mã / số chưa kiểm → tô nền. Hàm thuần, không React.
 *
 * Cách chọn màn (FE chỉ có route theo id, câu trả lời chỉ có mã):
 * - Mã đơn `SO-…` → danh sách đơn lọc theo mã (`/admin/orders?q=`). Chi tiết đơn `/admin/orders/[id]` cần UUID, câu
 *   trả lời không có; ô tìm của danh sách đơn đọc `?q=` (`useUrlFilters`).
 * - Mã thùng `LPN-…` → màn Thùng hàng mở sẵn chi tiết thùng (`/admin/inventory/cartons?lpn=`, `INVENTORY_ROUTES`).
 */
import { ADMIN_ROUTES } from "@/constants";
import { INVENTORY_ROUTES } from "@/constants/inventory";

/** Mã đơn bán và mã thùng (BE: `SO-20261117-000123`, `LPN-20261110-000001`). */
const CODE_SOURCE = String.raw`\b(?:SO|LPN)-[A-Z0-9]+(?:-[A-Z0-9]+)*\b`;
const ORDER_PREFIX = "SO-";

/** Đường dẫn màn của một mã, hoặc `null` nếu không phải mã đơn / mã thùng. */
export function codeHref(code: string): string | null {
  if (!new RegExp(`^${CODE_SOURCE}$`).test(code)) return null;
  const value = encodeURIComponent(code);
  return code.startsWith(ORDER_PREFIX)
    ? `${ADMIN_ROUTES.orders.list}?q=${value}`
    : `${INVENTORY_ROUTES.cartons}?lpn=${value}`;
}

export type AnswerSegment =
  | { kind: "text"; value: string }
  | { kind: "code"; value: string; href: string }
  | { kind: "unverified"; value: string };

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Tách một đoạn chữ thành chữ thường / mã có link / mã-số chưa kiểm. Mã chưa kiểm KHÔNG thành link (có thể không có
 * thật) — nó được tô nền. Chuỗi chưa kiểm dài trước để "128,4 triệu" thắng "128".
 */
export function splitAnswerText(text: string, unverified: readonly string[]): AnswerSegment[] {
  const tokens = [...new Set(unverified.filter((token) => token.trim().length > 0))].sort(
    (a, b) => b.length - a.length,
  );
  const parts = [...tokens.map(escapeRegExp), CODE_SOURCE];
  const pattern = new RegExp(parts.join("|"), "g");
  const segments: AnswerSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const value = match[0];
    const start = match.index;
    if (value.length === 0) continue;
    if (start > last) segments.push({ kind: "text", value: text.slice(last, start) });
    const href = tokens.includes(value) ? null : codeHref(value);
    segments.push(href ? { kind: "code", value, href } : { kind: "unverified", value });
    last = start + value.length;
  }
  if (last < text.length) segments.push({ kind: "text", value: text.slice(last) });
  return segments;
}
