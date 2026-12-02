/**
 * Nhãn đọc được cho mã kỹ thuật trong khung chat (backoffice-erp-ui B17: không hiện mã thô): tên công cụ, khoá phần
 * "Hôm nay", tên cột / tên bảng dữ liệu tra được. Hàm thuần.
 *
 * Cách chọn nhãn cột: có trong `ASSISTANT_COLUMN_LABELS` → nhãn tiếng Việt; không có → `humanizeKey` (tách camelCase và
 * dấu chấm thành chữ thường, viết hoa chữ đầu) — dễ đọc hơn tên trường, và không bịa nghĩa cho trường FE chưa biết.
 * Cột `id` / `…Id` bị bỏ: giá trị là UUID, không hiện lên giao diện.
 */
import { ASSISTANT_UNKNOWN_LABEL } from "@/constants/labels-assistant";
import {
  ASSISTANT_CHAT_LABELS,
  ASSISTANT_COLUMN_LABELS,
  ASSISTANT_SECTION_LABELS,
  ASSISTANT_TOOL_FALLBACK,
  ASSISTANT_TOOL_LABELS,
} from "@/constants/labels-assistant-chat";

import type { AnswerTable } from "../types";

const ID_COLUMN = /(^id$|Id$|\.id$)/;

/** "hold.statusBeforeHold" → "Hold status before hold". */
export function humanizeKey(key: string): string {
  const words = key
    .split(".")
    .flatMap((part) => part.replace(/([a-z0-9])([A-Z])/g, "$1 $2").split(/[\s_-]+/))
    .filter(Boolean)
    .map((word) => word.toLowerCase())
    .join(" ");
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : key;
}

/** Dòng "Đang tra …" của một event `tool`. */
export function lookingUpLabel(tool: string): string {
  const label = ASSISTANT_TOOL_LABELS[tool];
  return label ? ASSISTANT_CHAT_LABELS.lookingUp(label) : ASSISTANT_TOOL_FALLBACK;
}

export function sectionLabel(key: string): string {
  return ASSISTANT_SECTION_LABELS[key] ?? ASSISTANT_UNKNOWN_LABEL;
}

export function columnLabel(column: string): string {
  return ASSISTANT_COLUMN_LABELS[column] ?? humanizeKey(column);
}

/** Cột được hiện: bỏ cột mang UUID. */
export function visibleColumns(columns: readonly string[]): string[] {
  return columns.filter((column) => !ID_COLUMN.test(column));
}

/** Tên bảng: tên phần nếu khoá là phần đã biết, không thì tên công cụ đã tra, cuối cùng "Khác". */
export function tableTitle(table: Pick<AnswerTable, "key" | "tool">): string {
  const section = ASSISTANT_SECTION_LABELS[table.key];
  if (section) return section;
  const tool = ASSISTANT_TOOL_LABELS[table.tool];
  return tool ? tool.charAt(0).toUpperCase() + tool.slice(1) : ASSISTANT_UNKNOWN_LABEL;
}
