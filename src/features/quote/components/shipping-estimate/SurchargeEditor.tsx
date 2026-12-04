"use client";

import { useWatch } from "react-hook-form";
import { Wand2 } from "lucide-react";

import { QUOTE_SHIPPING_BUDGET_LABELS as B } from "@/constants/labels-quote-shipping";
import { formatMoney } from "@/lib/format/money";
import { formatFixed, formatNumber } from "@/lib/format/number";
import { distanceSuggestion } from "@/features/quote/pricing-selectors";
import { lineFee, shippingFee, wholeOf } from "@/features/quote/shipping-estimate-rules";
import { Button } from "@/components/ui/button";

import { SurchargeInputCell } from "./SurchargeInputCell";
import { SurchargeTotals } from "./SurchargeTotals";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues, QuoteShippingBudget } from "@/features/quote/types";

const C = B.surcharge.columns;
const TH = "px-2 py-1.5 font-medium";
const TD = "px-2 py-1.5 align-top";
const NUM = `${TD} text-right tabular-nums font-[family-name:var(--font-mono)]`;
/**
 * Secondary columns (carton volume, suggested surcharge): shown only when the table's box is wide enough (`@container`).
 * In the quote form's left column (≈ 42rem at 1366 px) line + cartons + the input + the line fee fit without a sideways
 * scroll; "Dùng gợi ý" still applies the suggestions and the totals below show the suggested fee.
 */
const WIDE_ONLY = "hidden @3xl:table-cell";
const vnd = (value: number) => formatMoney(value, "VND");

/**
 * VC-2 / VC-3 (14 BR-20 sửa 2026-12-01, HOP-DONG-API shipping-fee-2026-12-01 §1.5–§1.6): the surcharge per carton of each
 * line — suggested from the shipping fee by DISTANCE shared by volume (rounded up; never from the vehicle budget, flow
 * audit round 2 B3), changed freely by Sales, no approval — and the shipping fee
 * `F = Σ S_i × c_i` the server will put on the one SHIPPING_FEE line, with its difference from the budget (shown, never
 * blocking). `budget` is the current estimate (null when none or stale): without it the surcharges are typed by hand.
 */
export function SurchargeEditor({
  form,
  budget,
  onUseSuggestions,
}: {
  form: UseFormReturn<QuoteFormValues>;
  budget: QuoteShippingBudget | null;
  onUseSuggestions: () => void;
}) {
  const lines = useWatch({ control: form.control, name: "lines" }) ?? [];
  const errors = form.formState.errors.lines;
  const bySku = new Map((budget?.lines ?? []).map((line) => [line.sku, line]));
  const distance = budget?.distanceShippingFee ?? null;
  const rows = lines.map((line, index) => {
    const sku = (line.sku ?? "").trim().toUpperCase();
    const estimate = bySku.get(sku);
    return {
      index,
      sku,
      cartons: wholeOf(line.cartons) ?? 0,
      surcharge: wholeOf(line.shippingSurchargePerCarton),
      estimate,
      suggested: sku ? distanceSuggestion(distance, sku) : null,
      unmeasured:
        (estimate !== undefined && !estimate.estimable) ||
        (!!sku && !!distance?.unmeasuredSkus.includes(sku)),
    };
  });
  const fee = shippingFee(rows.filter((row) => row.sku));
  const hasSuggestions = rows.some((row) => row.suggested !== null);

  return (
    <section aria-labelledby="quote-surcharge-title" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="quote-surcharge-title" className="text-ink-primary text-xs font-semibold">
          {B.surcharge.title}
        </h3>
        {hasSuggestions && (
          <Button type="button" variant="outline" size="sm" onClick={onUseSuggestions}>
            <Wand2 className="text-dot-special size-3.5" aria-hidden="true" />
            {B.surcharge.useSuggestions}
          </Button>
        )}
      </div>
      <p className="text-ink-tertiary text-xs">{B.surcharge.hint}</p>
      <div className="@container overflow-x-auto">
        <table className="w-full text-[0.8125rem]">
          <caption className="sr-only">{B.surcharge.title}</caption>
          <thead className="bg-bg-subtle text-ink-secondary border-y border-(--table-line) text-left">
            <tr>
              <th scope="col" className={TH}>
                {C.line}
              </th>
              <th scope="col" className={`${TH} text-right`}>
                {C.cartons}
              </th>
              <th scope="col" className={`${TH} ${WIDE_ONLY} text-right`}>
                {C.volume}
              </th>
              <th scope="col" className={`${TH} ${WIDE_ONLY} text-right`}>
                {C.suggested}
              </th>
              <th scope="col" className={`${TH} text-right`}>
                {C.surcharge}
              </th>
              <th scope="col" className={`${TH} text-right`}>
                {C.lineFee}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-(--table-line)">
            {rows.map((row) => {
              return (
                <tr key={row.index}>
                  <th scope="row" className={`${TD} text-left font-normal`}>
                    <span className="text-ink-primary block">{row.index + 1}</span>
                    <span className="text-ink-tertiary block font-[family-name:var(--font-mono)] text-xs">
                      {row.sku || "—"}
                    </span>
                    {/* The suggested column is hidden in a narrow box: say here why there is no suggestion. */}
                    {row.unmeasured && (
                      <span className="text-warning-ink block text-xs @3xl:hidden">
                        {B.surcharge.unmeasured}
                      </span>
                    )}
                  </th>
                  <td className={NUM}>{formatNumber(row.cartons)}</td>
                  <td className={`${NUM} ${WIDE_ONLY}`}>
                    {row.estimate?.cartonVolumeM3 != null
                      ? formatFixed(row.estimate.cartonVolumeM3, 3)
                      : "—"}
                  </td>
                  <td className={`${NUM} ${WIDE_ONLY}`}>
                    {row.suggested !== null ? (
                      vnd(row.suggested)
                    ) : row.unmeasured ? (
                      <span className="text-warning-ink font-sans text-xs">
                        {B.surcharge.unmeasured}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <SurchargeInputCell
                    form={form}
                    index={row.index}
                    error={errors?.[row.index]?.shippingSurchargePerCarton?.message}
                  />
                  <td className={NUM}>
                    {row.surcharge !== null ? vnd(lineFee(row.surcharge, row.cartons)) : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <SurchargeTotals fee={fee} budget={budget} anyLine={rows.some((row) => row.sku !== "")} />
    </section>
  );
}
