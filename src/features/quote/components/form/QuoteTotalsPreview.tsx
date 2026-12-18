"use client";

import { useWatch } from "react-hook-form";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { formatMoney } from "@/lib/format/money";
import { formLineAmount } from "@/features/quote/carton-price";
import { cartonSurchargeAmount } from "@/features/quote/pricing-selectors";
import { previewTotals } from "@/features/quote/selectors";
import { shippingFee, wholeOf } from "@/features/quote/shipping-estimate-rules";

import type { UseFormReturn } from "react-hook-form";
import type { PreviewItem } from "@/features/quote/selectors";
import type { CustomerSku, Quote, QuoteFormValues } from "@/features/quote/types";

const T = QUOTE_FORM_LABELS.totals;
const NUM = "tabular-nums font-[family-name:var(--font-mono)]";

/**
 * Tạm tính dưới bảng dòng hàng (GIAO-DIEN §1.2, canh phải): tiền hàng = Σ thùng × giá thùng (F3; dòng cũ theo bậc giá;
 * ô giá trống theo giá đề xuất BE sẽ lưu),
 * phí đã nhập (phí vận chuyển = Σ phụ phí × thùng, VC-1), thuế từng khoản theo thuế suất BE đã điền lần lưu trước, tổng có
 * thuế. Không đoán: dòng chưa tính được thì chưa có tiền hàng; khoản chưa biết thuế suất thì thuế "tính khi lưu". Số chính
 * thức là của BE.
 */
export function QuoteTotalsPreview({
  form,
  quote,
  customerSkus = [],
  suggestedOf = () => null,
}: {
  form: UseFormReturn<QuoteFormValues>;
  quote?: Quote;
  /** SKU riêng của khách: `taxRate` (R5-4, khi BE trả) cho dòng chưa lưu (BO-UX-16). */
  customerSkus?: readonly CustomerSku[];
  /** The BE's suggested carton price of line `index`: a blank price is saved at it (ADR-0021). */
  suggestedOf?: (index: number) => number | null;
}) {
  const [lines, plateFees] = useWatch({ control: form.control, name: ["lines", "plateFees"] });
  const bySku = new Map(customerSkus.map((sku) => [sku.sku.trim().toUpperCase(), sku]));
  const saved = new Map(quote?.lines.map((line) => [line.sku, line]) ?? []);
  const lineRate = (sku: string) => saved.get(sku)?.taxRate ?? bySku.get(sku)?.taxRate ?? null;
  const items: (PreviewItem | null)[] = (lines ?? []).map((line, index) => {
    const sku = line.sku?.trim().toUpperCase() ?? "";
    const units = line.unitsPerCarton ?? saved.get(sku)?.unitsPerCarton ?? null;
    const amount = formLineAmount(line, units, suggestedOf(index));
    return amount === null ? null : { amount, taxRate: lineRate(sku) };
  });
  // Pricing plan §4: a line's surcharge per carton is a CARTON_SURCHARGE fee at the goods line's VAT (BE `CartonSurcharge`).
  const surcharges: PreviewItem[] = (lines ?? []).flatMap((line) => {
    const amount = cartonSurchargeAmount(line.cartonSurchargePerCarton, line.cartons);
    const sku = line.sku?.trim().toUpperCase() ?? "";
    return amount !== null && sku ? [{ amount, taxRate: lineRate(sku) }] : [];
  });
  // Pricing plan §3: the plate fee's own rate as typed; empty → the rate the BE filled at the last save, if any.
  const plateRate = (typed: string | undefined, sku: string) =>
    typed && Number.isFinite(Number(typed)) ? Number(typed) : feeRate("PLATE_FEE", sku);
  const feeRate = (kind: "PLATE_FEE" | "SHIPPING_FEE", sku?: string) =>
    quote?.fees.find((fee) => fee.kind === kind && (sku === undefined || fee.sku === sku))
      ?.taxRate ?? null;
  // VC-1 (HOP-DONG-API §1.6): the shipping fee is Σ surcharge × cartons of the lines, never typed.
  const shipping = shippingFee(
    (lines ?? []).map((line) => ({
      cartons: wholeOf(line.cartons) ?? 0,
      surcharge: wholeOf(line.shippingSurchargePerCarton),
    })),
  ).fee;
  const fees: PreviewItem[] = [
    ...(plateFees ?? [])
      .filter((fee) => Number(fee.amount) > 0)
      .map((fee) => ({ amount: Number(fee.amount), taxRate: plateRate(fee.taxRate, fee.sku) })),
    ...(shipping > 0 ? [{ amount: shipping, taxRate: feeRate("SHIPPING_FEE") }] : []),
    ...surcharges,
  ];
  const priced = items.length > 0 && items.every((item) => item !== null);
  const known = items.filter((item): item is PreviewItem => item !== null);
  const totals = previewTotals(known, fees);
  const taxKnown = priced && [...known, ...fees].every((item) => item.taxRate != null);
  const money = (value: number) => formatMoney(value, "VND");
  const muted = "text-ink-tertiary text-right";
  const line = "border-t border-(--table-line) pt-1";

  return (
    <dl
      aria-label={T.title}
      aria-live="polite"
      // Computed, not typed (kế hoạch 2): a tinted read-only strip, the total emphasised.
      className="bg-bg-subtle border-border-default ml-auto grid w-full max-w-sm grid-cols-[1fr_auto] gap-x-6 gap-y-1 rounded-(--r-sm) border p-3 text-sm"
    >
      <dt className="text-ink-secondary">{T.subtotal}</dt>
      <dd className={priced ? `text-right ${NUM}` : muted}>
        {priced ? money(totals.subtotal) : T.notPriced}
      </dd>
      <dt className="text-ink-secondary">{T.fees}</dt>
      <dd className={`text-right ${NUM}`}>{money(totals.fees)}</dd>
      <dt className="text-ink-secondary">{T.tax}</dt>
      <dd className={taxKnown ? `text-right ${NUM}` : muted}>
        {taxKnown ? money(totals.tax) : T.taxOnSave}
      </dd>
      <dt className={`text-ink-primary font-semibold ${line}`}>{T.total}</dt>
      <dd
        className={`${line} text-right text-base font-bold ${taxKnown ? `text-accent-text ${NUM}` : "text-ink-tertiary"}`}
      >
        {taxKnown ? money(totals.total) : "—"}
      </dd>
    </dl>
  );
}
