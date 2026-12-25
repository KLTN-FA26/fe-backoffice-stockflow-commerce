/** Hàm thuần của màn cách in — không side effect. */

import { PRINT_METHOD_LABELS as L } from "@/constants";

import { formatNumber } from "@/lib/format/number";

import type { PrintMethod, PrintMethodForm, PrintMethodFormOutput, PrintUsage } from "./types";

/** "Từ 1.000 cái · 5 ngày" — bỏ phần chưa khai; cả hai chưa khai → "Chưa khai". */
export function orderSummary(
  method: Pick<PrintMethod, "minOrderQuantity" | "leadTimeDays">,
): string {
  const parts = [
    method.minOrderQuantity != null ? L.orderMin(formatNumber(method.minOrderQuantity)) : null,
    method.leadTimeDays != null ? L.orderLead(method.leadTimeDays) : null,
  ].filter((part): part is string => part != null);
  return parts.length ? parts.join(" · ") : L.notDeclared;
}

/** Mức đang dùng; số chưa đếm được → "không rõ", không hiện 0 (FE-02 §B1). */
export function usageText(usage: PrintUsage): string {
  const count = (value: number | null | undefined) => (value == null ? L.unknown : String(value));
  return L.usageText(
    usage.variants,
    count(usage.designs),
    count(usage.pendingReviews),
    count(usage.warehouses),
  );
}

const text = (value: number | null | undefined) => (value == null ? "" : String(value));

/** Giá trị form từ cách in đã lưu (sửa) hoặc mặc định (tạo — BE mặc định `BLOCK`, `FLAT_DEVELOPED`). */
export function formValuesOf(method: PrintMethod | null): PrintMethodForm {
  return {
    code: method?.code ?? "",
    name: method?.name ?? "",
    sortOrder: text(method?.sortOrder),
    customerNote: method?.customerNote ?? "",
    inkMode: (method?.inkMode as PrintMethodForm["inkMode"] | undefined) ?? "SPOT",
    maxColours: text(method?.maxColours),
    whiteInk: method?.whiteInk ?? false,
    whiteCounts: method?.whiteCounts ?? true,
    whiteUnderbase: method?.whiteUnderbase ?? false,
    specialInks: method?.specialInks ?? false,
    toneMode: (method?.toneMode as PrintMethodForm["toneMode"] | undefined) ?? "SOLID",
    overLimitPolicy:
      (method?.overLimitPolicy as PrintMethodForm["overLimitPolicy"] | undefined) ?? "BLOCK",
    taperedCupArtwork:
      (method?.taperedCupArtwork as PrintMethodForm["taperedCupArtwork"] | undefined) ??
      "FLAT_DEVELOPED",
    minLineMm: text(method?.minLineMm),
    minTextPt: text(method?.minTextPt),
    minReverseLineMm: text(method?.minReverseLineMm),
    minReverseTextPt: text(method?.minReverseTextPt),
    minOrderQuantity: text(method?.minOrderQuantity),
    leadTimeDays: text(method?.leadTimeDays),
    note: "",
  };
}

const num = (value: string) => (value ? Number(value) : undefined);

/**
 * Thân `PrintMethodRequest` (FE-02 §B1). Không gửi `cells` → ma trận giữ nguyên. Sửa: `customerNote` rỗng = xoá
 * (BE "gửi rỗng = xoá"), số lượng tối thiểu / thời gian làm trống = 0 (BE xoá, không đổi `fingerprint`). Tạo: trống = không gửi.
 */
export function toPrintMethodBody(
  form: PrintMethodFormOutput,
  stored: { version: number } | null,
): Record<string, unknown> {
  const editing = stored != null;
  const cleared = (value: string) => (value ? Number(value) : editing ? 0 : undefined);
  const body: Record<string, unknown> = {
    ...(editing ? { version: stored.version } : { code: form.code }),
    name: form.name,
    inkMode: form.inkMode,
    maxColours: Number(form.maxColours),
    whiteInk: form.whiteInk,
    whiteCounts: form.whiteCounts,
    whiteUnderbase: form.whiteUnderbase,
    specialInks: form.specialInks,
    toneMode: form.toneMode,
    overLimitPolicy: form.overLimitPolicy,
    taperedCupArtwork: form.taperedCupArtwork,
    sortOrder: num(form.sortOrder),
    customerNote: editing ? form.customerNote : form.customerNote || undefined,
    minLineMm: num(form.minLineMm),
    minTextPt: num(form.minTextPt),
    minReverseLineMm: num(form.minReverseLineMm),
    minReverseTextPt: num(form.minReverseTextPt),
    minOrderQuantity: cleared(form.minOrderQuantity),
    leadTimeDays: cleared(form.leadTimeDays),
    note: form.note || undefined,
  };
  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined));
}
