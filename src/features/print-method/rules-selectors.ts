/** Hàm thuần của màn tra quy cách / ngoại lệ — không side effect. */

import { PRINT_RULES_LABELS as R, SEAM_MODE_LABELS } from "@/constants";

import { RULE_VALUE_FIELDS } from "./schemas-rules";

import type { VariantRuleForm, VariantRuleFormOutput } from "./schemas-rules";
import type { PrintOptionRow, VariantRule } from "./types";

const text = (value: number | null | undefined) => (value == null ? "" : String(value));

export function ruleFormValues(rule: VariantRule | null, variantDefaults?: Partial<VariantRuleForm>): VariantRuleForm {
  return {
    printMethodId: rule?.printMethodId ?? variantDefaults?.printMethodId ?? "",
    printLayout: rule?.printLayout ?? variantDefaults?.printLayout ?? "",
    allowed: rule?.allowed ?? true,
    maxColours: text(rule?.maxColours),
    frameWidthMm: text(rule?.frameWidthMm),
    frameHeightMm: text(rule?.frameHeightMm),
    seamMode: rule?.seamMode ?? "",
    seamGapMm: text(rule?.seamGapMm),
    safeTopMm: text(rule?.safeTopMm),
    safeBottomMm: text(rule?.safeBottomMm),
    safeSideMm: text(rule?.safeSideMm),
    bleedMm: text(rule?.bleedMm),
    reason: rule?.reason ?? "",
    note: "",
  };
}

/**
 * Thân `PrintVariantRuleRequest` (FE-02 §B3): `allowed=false` → không gửi giá trị nào; ô trống → không gửi (= theo ma
 * trận). `version` khi sửa ngoại lệ đã có.
 */
export function toVariantRuleBody(
  form: VariantRuleFormOutput,
  variantId: string,
  stored: { version: number } | null,
): Record<string, unknown> {
  const values = form.allowed
    ? Object.fromEntries(
        [...RULE_VALUE_FIELDS.map((field) => [field, form[field]] as const), ["seamMode", form.seamMode] as const]
          .filter(([, value]) => value !== "")
          .map(([field, value]) => [field, field === "seamMode" ? value : Number(value)]),
      )
    : {};
  return {
    variantId,
    printMethodId: form.printMethodId,
    printLayout: form.printLayout,
    allowed: form.allowed,
    ...values,
    reason: form.reason,
    ...(stored ? { version: stored.version } : {}),
    ...(form.note ? { note: form.note } : {}),
  };
}

/** Giá trị riêng của ngoại lệ, ngắn gọn: "1 màu · khung 50 mm"; không có → "Theo ma trận". */
export function overrideSummary(rule: VariantRule): string {
  const parts = [
    rule.maxColours != null ? `${rule.maxColours} màu` : null,
    rule.frameWidthMm != null ? `khung ${rule.frameWidthMm} mm` : null,
    rule.seamMode ? `${SEAM_MODE_LABELS[rule.seamMode] ?? rule.seamMode} ${rule.seamGapMm ?? 0} mm` : null,
    rule.bleedMm != null ? `tràn ${rule.bleedMm} mm` : null,
  ].filter((part): part is string => part != null);
  return parts.length ? parts.join(" · ") : R.followMatrix;
}

/** "60 mm" khung hoặc "Dán keo 13 mm" khe của một lựa chọn in. */
export function frameText(option: PrintOptionRow): string {
  if (option.frameWidthMm != null)
    return option.frameHeightMm != null ? `${option.frameWidthMm}×${option.frameHeightMm} mm` : `${option.frameWidthMm} mm`;
  if (option.seamMode) return `${SEAM_MODE_LABELS[option.seamMode] ?? option.seamMode} ${option.seamGapMm ?? 0} mm`;
  return "—";
}
