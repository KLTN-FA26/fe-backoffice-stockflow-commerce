"use client";

import { useWatch } from "react-hook-form";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { formatMoney } from "@/lib/format/money";
import { formLineAmount } from "@/features/quote/carton-price";
import { previewTotals } from "@/features/quote/selectors";
import { shippingFee, wholeOf } from "@/features/quote/shipping-estimate-rules";

import type { UseFormReturn } from "react-hook-form";
import type { PreviewItem } from "@/features/quote/selectors";
import type { CustomerSku, Quote, QuoteFormValues } from "@/features/quote/types";

const T = QUOTE_FORM_LABELS.totals;
const NUM = "tabular-nums font-[family-name:var(--font-mono)]";

/**
 * Tạm tính dưới bảng dòng hàng (GIAO-DIEN §1.2, canh phải): tiền hàng = Σ thùng × giá thùng (F3; dòng cũ theo bậc giá),
 * phí đã nhập (phí vận chuyển = Σ phụ phí × thùng, VC-1), thuế từng khoản theo thuế suất BE đã điền lần lưu trước, tổng có
 * thuế. Không đoán: dòng chưa tính được thì chưa có tiền hàng; khoản chưa biết thuế suất thì thuế "tính khi lưu". Số chính
 * thức là của BE.
 */
export function QuoteTotalsPreview({
  form,
  quote,
  customerSkus = [],
}: {
  form: UseFormReturn<QuoteFormValues>;
  quote?: Quote;
  /** SKU riêng của khách: `taxRate` (R5-4, khi BE trả) cho dòng chưa lưu (BO-UX-16). */
  customerSkus?: readonly CustomerSku[];
}) {
  const [lines, plateFees] = useWatch({ control: form.control, name: ["lines", "plateFees"] });
  const bySku = new Map(customerSkus.map((sku) => [sku.sku.trim().toUpperCase(), sku]));
  const saved = new Map(quote?.lines.map((line) => [line.sku, line]) ?? []);
  const items: (PreviewItem | null)[] = (lines ?? []).map((line) => {
    const sku = line.sku?.trim().toUpperCase() ?? "";
    const known = saved.get(sku);
    const customerSku = bySku.get(sku);
    const amount = formLineAmount(line, line.unitsPerCarton ?? known?.unitsPerCarton ?? null);
    return amount === null
      ? null
      : { amount, taxRate: known?.taxRate ?? customerSku?.taxRate ?? null };
  });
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
      .map((fee) => ({ amount: Number(fee.amount), taxRate: feeRate("PLATE_FEE", fee.sku) })),
    ...(shipping > 0 ? [{ amount: shipping, taxRate: feeRate("SHIPPING_FEE") }] : []),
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
      className="ml-auto grid w-full max-w-sm grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-sm"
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
        className={`${line} text-right font-semibold ${taxKnown ? `text-ink-primary ${NUM}` : "text-ink-tertiary"}`}
      >
        {taxKnown ? money(totals.total) : "—"}
      </dd>
    </dl>
  );
}
