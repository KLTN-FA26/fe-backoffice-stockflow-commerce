/**
 * Mã nhãn vận chuyển của thùng: `<label_code>-V<label_version>`, vd `SO-20261126-000001-C3-V2` (SPEC 02/12 §3, mục 6).
 * Hàm này CHỈ để hiển thị (đọc số phiên bản cho câu báo "Nhãn cũ (v1)"); đúng / sai mã luôn do BE quyết.
 */

/** Cùng biểu thức với BE (§3): phần gốc `…-C<n>`, rồi `-V<số>`; không phân biệt hoa thường. Thiếu `-V` → không đọc được số. */
const LABEL_BARCODE = /^(.+-C\d+)-V(\d+)$/i;

export interface ParsedLabelCode {
  /** Phần `…-C<n>` (mã nhãn gốc của thùng). */
  base: string;
  version: number;
}

export function parseLabelCode(code: string): ParsedLabelCode | undefined {
  const match = LABEL_BARCODE.exec(code.trim());
  const base = match?.[1];
  const version = match?.[2];
  return base && version ? { base, version: Number(version) } : undefined;
}

/** Ghép lại mã quét từ mã gốc + phiên bản (cùng dạng BE trả ở `labelBarcode`). */
export const formatLabelCode = (base: string, version: number): string => `${base}-V${version}`;
