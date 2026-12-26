/**
 * Lịch sử cấu hình in — hàm thuần (FE-02 §B4): trường nào đổi giữa `before` / `after`, đổi giá trị sang chữ, dòng nào
 * mở đầu một lần lưu (`changeSetId`) để gom thời điểm / người sửa / lý do lên dòng đầu.
 */

import {
  PRINT_HISTORY_FIELD_LABELS,
  PRINT_HISTORY_ID_FIELDS,
  PRINT_HISTORY_LABELS as H,
  PRINT_HISTORY_VALUE_LABELS,
  PRINT_LAYOUT_LABELS,
} from "@/constants";

import { materialTitle } from "@/lib/references/print-materials";

import type { PrintMaterial } from "@/lib/references/print-materials";

import type { PrintRuleChange } from "./history";

export interface FieldChange {
  key: string;
  label: string;
  before: string | null;
  after: string | null;
}

const ID_FIELDS: ReadonlySet<string> = new Set(PRINT_HISTORY_ID_FIELDS);

/** Nhãn đọc từ dữ liệu (tên chất liệu in theo mã), thêm vào nhãn cố định của từng trường. */
export type ValueLabels = Readonly<Record<string, Readonly<Record<string, string>>>>;

/** Giá trị JSON → chữ: mã → nhãn, boolean → Có/Không, mảng nối dấu phẩy, null / rỗng → "—". */
export function fieldValueText(key: string, value: unknown, extra: ValueLabels = {}): string {
  const labels = extra[key] ?? PRINT_HISTORY_VALUE_LABELS[key];
  const one = (item: unknown): string => {
    if (item == null || item === "") return H.none;
    if (typeof item === "boolean") return item ? H.yes : H.no;
    const text = typeof item === "object" ? JSON.stringify(item) : String(item);
    return labels?.[text] ?? text;
  };
  if (Array.isArray(value)) return value.length === 0 ? H.none : value.map(one).join(", ");
  return one(value);
}

/** Hình dạng của loại sản phẩm in hay của chất liệu mà dòng này sửa; cấp khác không có. */
function shapeOf({ before, after }: Pick<PrintRuleChange, "before" | "after">): string | null {
  const shape = (after ?? before)?.shape;
  return typeof shape === "string" ? shape : null;
}

/** Tên chất liệu cho một dòng: mã chỉ riêng trong một hình dạng, nên lấy tên theo hình dạng của chính dòng đó. */
export function materialNamesOf(
  change: Pick<PrintRuleChange, "before" | "after">,
  materials: readonly PrintMaterial[] | undefined,
): ValueLabels {
  const shape = shapeOf(change);
  const own = (materials ?? []).filter((material) => material.shape === shape);
  return { materials: Object.fromEntries(own.map(({ code, name }) => [code, name])) };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Trường đổi của một dòng: thêm → mọi trường có giá trị của `after`; xoá → của `before`; sửa → trường khác nhau. Bỏ trường
 * id (đã hiện ở cột "Áp cho"). Giữ thứ tự cột BE.
 */
export function changedFields(
  change: Pick<PrintRuleChange, "before" | "after">,
  extra: ValueLabels = {},
): FieldChange[] {
  const before = change.before ?? {};
  const after = change.after ?? {};
  const keys = [...new Set([...Object.keys(after), ...Object.keys(before)])];
  return keys
    .filter((key) => !ID_FIELDS.has(key))
    .filter((key) => {
      if (!change.before) return after[key] != null;
      if (!change.after) return before[key] != null;
      return !same(before[key], after[key]);
    })
    .map((key) => ({
      key,
      label: PRINT_HISTORY_FIELD_LABELS[key] ?? key,
      before: change.before ? fieldValueText(key, before[key], extra) : null,
      after: change.after ? fieldValueText(key, after[key], extra) : null,
    }));
}

/** "SCREEN · LY-12OZ · Một mặt" — phần nào vắng thì bỏ. */
export function changeTarget(change: PrintRuleChange): string {
  const layout = change.printLayout
    ? (PRINT_LAYOUT_LABELS[change.printLayout] ?? change.printLayout)
    : null;
  const parts = [
    change.printMethodCode,
    change.printProductTypeCode,
    change.variantSku,
    layout,
    change.printMaterialCode && materialTitle(change.printMaterialCode, shapeOf(change)),
  ];
  const text = parts.filter((part): part is string => Boolean(part)).join(" · ");
  return text || H.none;
}

/** id các dòng mở đầu một lần lưu trong trang (dòng trước khác `changeSetId`). */
export function changeSetStarts(rows: readonly PrintRuleChange[]): ReadonlySet<string> {
  return new Set(
    rows
      .filter((row, index) => rows[index - 1]?.changeSetId !== row.changeSetId)
      .map((row) => row.id),
  );
}
