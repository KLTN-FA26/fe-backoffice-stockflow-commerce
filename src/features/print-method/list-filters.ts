/**
 * Lọc hai danh sách cấu hình in ở FE (data-table-mode-a §4.1): BE trả cả danh sách cách in / loại sản phẩm in, không có
 * tham số tìm, nên ô tìm chính, lọc trong "Bộ lọc" và lọc trên header cột đều so trên dòng đã tải. Hàm thuần.
 */

import { INK_MODE_LABELS, PRINT_SHAPE_LABELS } from "@/constants";

import { materialKey } from "@/lib/references/print-materials";
import { textIncludes } from "@/lib/text-match";
import type { PrintMaterial } from "@/lib/references/print-materials";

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

/** Tên chất liệu theo hình dạng + mã — đọc từ trang Chất liệu in (`materialLabels`, dữ liệu từ 2026-12-20). */
export type MaterialNames = Readonly<Record<string, string>>;

/** Chất liệu của loại bằng chữ người đọc ("Giấy trắng, Kraft"); mã chưa có tên thì hiện mã. */
export const materialText = (row: PrintProductType, names: MaterialNames = {}) =>
  row.materials.map((m) => names[materialKey(row.shape, m)] ?? m).join(", ");

/** Loại nhận chất liệu đang lọc không. Lọc mang cả hình dạng; đường dẫn lưu từ trước chỉ có mã thì vẫn lọc theo mã. */
const takesMaterial = (row: PrintProductType, material: string) =>
  row.materials.some((m) => material === m || material === materialKey(row.shape, m));

/** Ô tìm chính khớp mã, tên, hoặc chất liệu (mã lẫn chữ); các lọc khác cùng phải khớp. */
export function matchesType(
  row: PrintProductType,
  f: TypeListFilter,
  names: MaterialNames = {},
): boolean {
  const searchable = [row.code, row.name, materialText(row, names), ...row.materials];
  return (
    searchable.some((text) => textIncludes(text, f.q)) &&
    textIncludes(row.code, f.code) &&
    textIncludes(row.name, f.name) &&
    (!f.status || row.status === f.status) &&
    (!f.shape || row.shape === f.shape) &&
    (!f.material || takesMaterial(row, f.material))
  );
}

/** Lựa chọn hình dạng / chất liệu có trong danh sách loại (mã → chữ), để lọc không đưa ra lựa chọn rỗng. */
export function typeFacetOptions(rows: readonly PrintProductType[], names: MaterialNames = {}) {
  const shapes = [...new Set(rows.map((row) => row.shape))];
  // Khoá theo hình dạng: túi và hộp có thể mang cùng một mã, mỗi bên một tên.
  const materials = new Map(
    rows.flatMap((row) => row.materials.map((m) => [materialKey(row.shape, m), m] as const)),
  );
  return {
    shapes: shapes.map((value) => ({ value, label: PRINT_SHAPE_LABELS[value] ?? value })),
    materials: [...materials].map(([value, code]) => ({ value, label: names[value] ?? code })),
  };
}

/** Kiểu mực bằng chữ — dùng chung cho lựa chọn lọc. */
export const inkModeOptions = (values: readonly string[]) =>
  values.map((value) => ({ value, label: INK_MODE_LABELS[value] ?? value }));

/** Bộ lọc danh sách chất liệu in (chốt 2026-12-20). */
export interface MaterialListFilter {
  q: string;
  code: string;
  name: string;
  status: string | null;
  shape: string | null;
  tone: string | null;
}

/** Ô tìm chính khớp mã, tên hoặc lưu ý cho khách; các lọc khác cùng phải khớp. */
export function matchesMaterial(row: PrintMaterial, f: MaterialListFilter): boolean {
  const searchable = [row.code, row.name, row.customerNote ?? ""];
  return (
    searchable.some((text) => textIncludes(text, f.q)) &&
    textIncludes(row.code, f.code) &&
    textIncludes(row.name, f.name) &&
    (!f.status || row.status === f.status) &&
    (!f.shape || row.shape === f.shape) &&
    (!f.tone || row.tone === f.tone)
  );
}
