/**
 * Chữ của một ô thông tin (nhãn + giá trị) dùng chung cho mọi khung thông tin: `Fact`, `ProfileFact`, `InlineFacts`,
 * `InfoItem`, `InfoRow`. Nhãn 13px, giá trị 14px; số và ngày dùng phông nội dung, chữ số đều bề ngang — phông mã chỉ
 * dành cho mã (đơn, SKU, biển số). Bảng theo `CELL` ở `column-helpers`. Không chứa nghiệp vụ.
 */
export const FACT_LABEL_CLASS = "text-ink-secondary text-[0.8125rem]";
export const FACT_VALUE_CLASS = "text-ink-primary text-sm font-medium break-words tabular-nums";
/** Mã trong ô thông tin (đơn, SKU, biển số, mã số thuế). */
export const FACT_CODE_CLASS = "font-[family-name:var(--font-mono)]";
