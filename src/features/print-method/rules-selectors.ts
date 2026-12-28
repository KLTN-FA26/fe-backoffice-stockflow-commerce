/** Hàm thuần của màn tra quy cách / ngoại lệ — không side effect. */

import {
  INK_MODE_LABELS,
  OVER_LIMIT_POLICY_LABELS,
  PRINT_METHOD_LABELS as L,
  PRINT_RULES_LABELS as R,
  SEAM_MODE_LABELS,
  TAPERED_CUP_ARTWORK_LABELS,
  TONE_MODE_LABELS,
} from "@/constants";

import { formatNumber } from "@/lib/format/number";

import { RULE_VALUE_FIELDS } from "./schemas-rules";

import type { VariantRuleForm, VariantRuleFormOutput } from "./schemas-rules";
import type { PrintOptionRow, VariantRule } from "./types";

const text = (value: number | null | undefined) => (value == null ? "" : String(value));

export function ruleFormValues(
  rule: VariantRule | null,
  variantDefaults?: Partial<VariantRuleForm>,
): VariantRuleForm {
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
        [
          ...RULE_VALUE_FIELDS.map((field) => [field, form[field]] as const),
          ["seamMode", form.seamMode] as const,
        ]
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

/** Khung riêng của ngoại lệ: rộng, cao, hoặc cả hai; không đặt cạnh nào thì null. */
function overrideFrame({ frameWidthMm: width, frameHeightMm: height }: VariantRule): string | null {
  if (width != null)
    return height != null ? R.overrideFrame(width, height) : R.overrideFrameWidth(width);
  return height != null ? R.overrideFrameHeight(height) : null;
}

/** Khe riêng của ngoại lệ: kiểu khe và độ rộng, hoặc chỉ độ rộng. */
function overrideSeam({ seamMode, seamGapMm }: VariantRule): string | null {
  if (seamMode) return `${SEAM_MODE_LABELS[seamMode] ?? seamMode} ${seamGapMm ?? 0} mm`;
  return seamGapMm != null ? R.overrideGap(seamGapMm) : null;
}

const when = (value: number | null | undefined, label: (value: number) => string) =>
  value == null ? null : label(value);

/**
 * Giá trị riêng của ngoại lệ, ngắn gọn: "1 màu · khung 50 mm"; không có → "Theo ma trận". Kể ĐỦ mọi ô ngoại lệ đổi được
 * (`RULE_VALUE_FIELDS` + khe): sót một ô thì ngoại lệ chỉ đổi ô đó đọc thành không có gì khác.
 */
export function overrideSummary(rule: VariantRule): string {
  const parts = [
    when(rule.maxColours, R.overrideColours),
    overrideFrame(rule),
    overrideSeam(rule),
    when(rule.safeTopMm, R.overrideSafeTop),
    when(rule.safeBottomMm, R.overrideSafeBottom),
    when(rule.safeSideMm, R.overrideSafeSide),
    when(rule.bleedMm, R.overrideBleed),
  ].filter((part): part is string => part != null);
  return parts.length ? parts.join(" · ") : R.followMatrix;
}

export interface MethodDetail {
  code: string;
  name: string;
  /** Ghi chú khách thấy dưới tên cách in; null = không có. */
  note: string | null;
  facts: readonly (readonly [label: string, value: string])[];
}

const yesNo = (value: boolean | null) => (value == null ? null : value ? R.yes : R.no);
const named = (labels: Readonly<Record<string, string>>, value: string | null) =>
  value == null ? null : (labels[value] ?? value);
const amount = (value: number | null) => (value == null ? null : formatNumber(value));

/**
 * Mực, nét và chữ nhỏ nhất của từng cách in có trong các lựa chọn của một mẫu. Những giá trị này là của CÁCH IN (ma trận
 * và ngoại lệ chỉ đổi số màu, khung, khe, lề), nên cách in có nhiều kiểu vùng in chỉ kể một lần. Dạng file thân côn chỉ
 * có nghĩa với ly. Giá trị BE không trả thì bỏ dòng.
 */
export function methodDetails(
  options: readonly PrintOptionRow[],
  shape: string | null,
): MethodDetail[] {
  const first = new Map<string, PrintOptionRow>();
  for (const option of options)
    if (!first.has(option.methodCode)) first.set(option.methodCode, option);
  return [...first.values()].map((o) => {
    const facts: [string, string | null][] = [
      [L.inkMode, named(INK_MODE_LABELS, o.inkMode)],
      [L.toneMode, named(TONE_MODE_LABELS, o.toneMode)],
      [L.overLimitPolicy, named(OVER_LIMIT_POLICY_LABELS, o.overLimitPolicy)],
      [
        L.taperedCupArtwork,
        shape === "CUP" ? named(TAPERED_CUP_ARTWORK_LABELS, o.taperedCupArtwork) : null,
      ],
      [L.whiteInk, yesNo(o.whiteInk)],
      [L.whiteCounts, yesNo(o.whiteCounts)],
      [L.whiteUnderbase, yesNo(o.whiteUnderbase)],
      [L.specialInks, yesNo(o.specialInks)],
      [L.minLineMm, amount(o.minLineMm)],
      [L.minTextPt, amount(o.minTextPt)],
      [L.minReverseLineMm, amount(o.minReverseLineMm)],
      [L.minReverseTextPt, amount(o.minReverseTextPt)],
    ];
    return {
      code: o.methodCode,
      name: o.methodName,
      note: o.customerNote,
      facts: facts.filter((fact): fact is [string, string] => fact[1] != null),
    };
  });
}

/** "60 mm" khung hoặc "Dán keo 13 mm" khe của một lựa chọn in. */
export function frameText(option: PrintOptionRow): string {
  if (option.frameWidthMm != null)
    return option.frameHeightMm != null
      ? `${option.frameWidthMm}×${option.frameHeightMm} mm`
      : `${option.frameWidthMm} mm`;
  if (option.seamMode)
    return `${SEAM_MODE_LABELS[option.seamMode] ?? option.seamMode} ${option.seamGapMm ?? 0} mm`;
  return "—";
}
