/**
 * Lọc hai danh sách cấu hình in ở FE (data-table-mode-a §4.1): BE trả cả danh sách cách in / loại sản phẩm in, không có
 * tham số tìm, nên ô tìm chính, lọc trong "Bộ lọc" và lọc trên header cột đều so trên dòng đã tải. Hàm thuần.
 */

import { INK_MODE_LABELS, PRINT_MATERIAL_LABELS, PRINT_SHAPE_LABELS } from "@/constants";

import { textIncludes } from "@/lib/text-match";

import { orderSummary } from "./selectors";

import type { PrintMethod, PrintProductType } from "./types";

/** Bộ lọc danh sách cách in: chữ thì rỗng là không lọc, lựa chọn thì null là không lọc. */
export interface MethodListFilter {
  q: string;
  code: string;
  name: string;
  order: string;
  status: string | null;
  ink: string | null;
  policy: string | null;
  colours: string | null;
}

/** Ô tìm chính khớp mã HOẶC tên (bỏ dấu, không phân biệt hoa thường); các lọc khác cùng phải khớp. */
export function matchesMethod(row: PrintMethod, f: MethodListFilter): boolean {
  return (
    (textIncludes(row.code, f.q) || textIncludes(row.name, f.q)) &&
    textIncludes(row.code, f.code) &&
    textIncludes(row.name, f.name) &&
    textIncludes(orderSummary(row), f.order) &&
    (!f.status || row.status === f.status) &&
    (!f.ink || row.inkMode === f.ink) &&
    (!f.policy || row.overLimitPolicy === f.policy) &&
    (!f.colours || String(row.maxColours) === f.colours)
  );
}

/** Các mức "Tối đa màu" có trong danh sách, tăng dần — lựa chọn của lọc cột. */
export function colourLimits(rows: readonly PrintMethod[]): number[] {
  return [...new Set(rows.map((row) => row.maxColours))].sort((a, b) => a - b);
}

/** Bộ lọc danh sách loại sản phẩm in. */
export interface TypeListFilter {
  q: string;
  code: string;
  name: string;
  status: string | null;
  shape: string | null;
  material: string | null;
}

/** Chất liệu của loại bằng chữ người đọc ("Giấy trắng, Kraft"). */
export const materialText = (row: PrintProductType) =>
  row.materials.map((m) => PRINT_MATERIAL_LABELS[m] ?? m).join(", ");

/** Ô tìm chính khớp mã, tên, hoặc chất liệu (mã lẫn chữ); các lọc khác cùng phải khớp. */
export function matchesType(row: PrintProductType, f: TypeListFilter): boolean {
  const searchable = [row.code, row.name, materialText(row), ...row.materials];
  return (
    searchable.some((text) => textIncludes(text, f.q)) &&
    textIncludes(row.code, f.code) &&
    textIncludes(row.name, f.name) &&
    (!f.status || row.status === f.status) &&
    (!f.shape || row.shape === f.shape) &&
    (!f.material || row.materials.includes(f.material))
  );
}

/** Lựa chọn hình dạng / chất liệu có trong danh sách loại (mã → chữ), để lọc không đưa ra lựa chọn rỗng. */
export function typeFacetOptions(rows: readonly PrintProductType[]) {
  const shapes = [...new Set(rows.map((row) => row.shape))];
  const materials = [...new Set(rows.flatMap((row) => row.materials))];
  return {
    shapes: shapes.map((value) => ({ value, label: PRINT_SHAPE_LABELS[value] ?? value })),
    materials: materials.map((value) => ({ value, label: PRINT_MATERIAL_LABELS[value] ?? value })),
  };
}

/** Kiểu mực bằng chữ — dùng chung cho lựa chọn lọc. */
export const inkModeOptions = (values: readonly string[]) =>
  values.map((value) => ({ value, label: INK_MODE_LABELS[value] ?? value }));
