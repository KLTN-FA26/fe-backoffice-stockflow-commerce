/**
 * Ma trận cách in × loại sản phẩm in × kiểu vùng in (FE-02 §B1 `cells`, §B2). Luật số đo gương BE
 * `PrintCellValues.geometryProblem`: ly in một / hai mặt cần khung rộng (cao tuỳ chọn), không khe nối; ly in quấn quanh
 * thân cần khe nối (có kiểu thì có độ rộng, khe hở > 0), không khung; túi, hộp không khung, không khe. Tối đa màu của ô không
 * vượt của cách in. Ô số để chuỗi (giữ điều người dùng gõ), đổi sang số khi gửi.
 */

import {
  PRINT_MATRIX_LABELS as M,
  PRINT_METHOD_LABELS as L,
  PRINT_METHOD_LIMITS as LIMITS,
  SEAM_MODE_LABELS,
} from "@/constants";

import { layoutName } from "@/lib/domain/print-layout";

import type { PrintCell, PrintProductType } from "./types";

export interface CellDraft {
  maxColours: string;
  frameWidthMm: string;
  frameHeightMm: string;
  seamMode: string;
  seamGapMm: string;
  safeTopMm: string;
  safeBottomMm: string;
  safeSideMm: string;
  bleedMm: string;
}
export type CellDraftField = keyof CellDraft;

/** Ô của ma trận đang sửa: khoá `<loại>|<kiểu vùng in>` → số đo; vắng = không in. */
export type MatrixDraft = Readonly<Record<string, CellDraft>>;

export interface MatrixRow {
  id: string;
  code: string;
  name: string;
  shape: string;
  inactive: boolean;
}

export const cellKey = (typeId: string, layout: string) => `${typeId}|${layout}`;
const text = (value: number | null | undefined) => (value == null ? "" : String(value));

export const EMPTY_CELL: CellDraft = {
  maxColours: "",
  frameWidthMm: "",
  frameHeightMm: "",
  seamMode: "",
  seamGapMm: "",
  safeTopMm: "0",
  safeBottomMm: "0",
  safeSideMm: "0",
  bleedMm: "0",
};

export function draftsFromCells(cells: readonly PrintCell[]): MatrixDraft {
  return Object.fromEntries(
    cells.map((cell) => [
      cellKey(cell.printProductTypeId, cell.printLayout),
      {
        maxColours: text(cell.maxColours),
        frameWidthMm: text(cell.frameWidthMm),
        frameHeightMm: text(cell.frameHeightMm),
        seamMode: cell.seamMode ?? "",
        seamGapMm: text(cell.seamGapMm),
        safeTopMm: text(cell.safeTopMm),
        safeBottomMm: text(cell.safeBottomMm),
        safeSideMm: text(cell.safeSideMm),
        bleedMm: text(cell.bleedMm),
      },
    ]),
  );
}

/** Hàng ma trận: loại đang dùng + loại đã tắt mà ô đã lưu còn trỏ tới (vẫn phải thấy để bỏ ô). */
export function matrixRows(
  types: readonly PrintProductType[],
  cells: readonly PrintCell[],
): MatrixRow[] {
  const rows: MatrixRow[] = types
    .filter((type) => type.status === "ACTIVE")
    .map((type) => ({
      id: type.id,
      code: type.code,
      name: type.name,
      shape: type.shape,
      inactive: false,
    }));
  for (const cell of cells)
    if (!rows.some((row) => row.id === cell.printProductTypeId))
      rows.push({
        id: cell.printProductTypeId,
        code: cell.productTypeCode,
        name: cell.productTypeName,
        shape: cell.shape,
        inactive: true,
      });
  return rows;
}

/** Ô nào cần khung, ô nào cần khe nối — theo hình dạng + kiểu vùng in. */
export const cellGeometry = (shape: string, layout: string) => ({
  framed: shape === "CUP" && layout !== "FULL_WRAP",
  seamed: shape === "CUP" && layout === "FULL_WRAP",
  frameHeight: shape === "CUP" && layout !== "FULL_WRAP",
});

const decimalOk = (value: string) => !value.trim() || LIMITS.decimalPattern.test(value.trim());

/** Lỗi theo ô số đo (rỗng = hợp lệ). `methodMax`: tối đa màu của cách in. */
export function cellIssues(
  draft: CellDraft,
  shape: string,
  layout: string,
  methodMax: number | null,
): Partial<Record<CellDraftField, string>> {
  const issues: Partial<Record<CellDraftField, string>> = {};
  const { framed, seamed } = cellGeometry(shape, layout);
  const colours = draft.maxColours.trim();
  if (colours) {
    const value = Number(colours);
    if (!Number.isInteger(value) || value < 1) issues.maxColours = L.wholeFrom(1);
    else if (methodMax != null && value > methodMax) issues.maxColours = M.coloursOver(methodMax);
  }
  for (const field of [
    "frameWidthMm",
    "frameHeightMm",
    "seamGapMm",
    "safeTopMm",
    "safeBottomMm",
    "safeSideMm",
    "bleedMm",
  ] as const)
    if (!decimalOk(draft[field])) issues[field] = L.decimal;
  if (framed && !draft.frameWidthMm.trim()) issues.frameWidthMm ??= M.frameRequired;
  if (seamed && !draft.seamMode) issues.seamMode = M.seamRequired;
  if (seamed && draft.seamMode && !draft.seamGapMm.trim()) issues.seamGapMm ??= M.seamGapRequired;
  if (seamed && draft.seamMode === "GAP" && draft.seamGapMm.trim() && Number(draft.seamGapMm) <= 0)
    issues.seamGapMm ??= M.gapPositive;
  return issues;
}

const num = (value: string) => (value.trim() ? Number(value) : null);

/**
 * Thân `PrintCellRequest[]` từ bản nháp. Chỉ gửi số đo hợp với hình dạng (khung cho ly một / hai mặt, khe cho ly quấn
 * quanh thân) — số còn sót lại khi đổi kiểu bị bỏ, BE không từ chối vì `Geometry`.
 */
export function toCellRequests(
  draft: MatrixDraft,
  rows: readonly MatrixRow[],
): Record<string, unknown>[] {
  return Object.entries(draft).flatMap(([key, cell]) => {
    const [typeId, layout] = key.split("|");
    const row = rows.find((candidate) => candidate.id === typeId);
    if (!typeId || !layout || !row) return [];
    const { framed, seamed, frameHeight } = cellGeometry(row.shape, layout);
    return [
      {
        printProductTypeId: typeId,
        printLayout: layout,
        maxColours: num(cell.maxColours),
        frameWidthMm: framed ? num(cell.frameWidthMm) : null,
        frameHeightMm: frameHeight ? num(cell.frameHeightMm) : null,
        seamMode: seamed && cell.seamMode ? cell.seamMode : null,
        seamGapMm: seamed && cell.seamMode ? num(cell.seamGapMm) : null,
        safeTopMm: num(cell.safeTopMm) ?? 0,
        safeBottomMm: num(cell.safeBottomMm) ?? 0,
        safeSideMm: num(cell.safeSideMm) ?? 0,
        bleedMm: num(cell.bleedMm) ?? 0,
      },
    ];
  });
}

/** Tóm tắt ngắn trong ô: "3 màu · Khung 60 mm · Tràn 3 mm"; ô của hộp nói mặt được in trước: "Cả sáu mặt · 3 màu". */
export function cellSummary(cell: CellDraft, shape: string, layout: string): string {
  const { framed, seamed } = cellGeometry(shape, layout);
  const parts = [
    shape === "BOX" ? layoutName(shape, layout) : null,
    cell.maxColours.trim() ? M.summaryColours(Number(cell.maxColours)) : null,
    framed && cell.frameWidthMm.trim()
      ? M.summaryFrame(cell.frameWidthMm, cell.frameHeightMm.trim() || null)
      : null,
    seamed && cell.seamMode
      ? M.summarySeam(SEAM_MODE_LABELS[cell.seamMode] ?? cell.seamMode, cell.seamGapMm || "0")
      : null,
    Number(cell.bleedMm) > 0 ? M.summaryBleed(cell.bleedMm) : null,
  ].filter((part): part is string => part != null);
  return parts.join(" · ");
}

/** Hai bản nháp có khác nhau không — chỉ gửi `cells` khi ma trận thật sự đổi (gửi = thay cả ma trận). */
export function matrixChanged(a: MatrixDraft, b: MatrixDraft): boolean {
  return JSON.stringify(Object.entries(a).sort()) !== JSON.stringify(Object.entries(b).sort());
}

/** `cells[3].frameWidthMm` (lỗi BE) → khoá ô của phần tử thứ 3 trong mảng đã gửi. */
export function cellErrorKeys(
  fieldErrors: Readonly<Record<string, string>> | undefined,
  sent: readonly Record<string, unknown>[],
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [field, message] of Object.entries(fieldErrors ?? {})) {
    const match = /^cells\[(\d+)\]/.exec(field);
    const cell = match ? sent[Number(match[1])] : undefined;
    if (cell) out[cellKey(String(cell.printProductTypeId), String(cell.printLayout))] = message;
  }
  return out;
}
