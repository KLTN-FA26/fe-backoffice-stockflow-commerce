"use client";

import { useWatch } from "react-hook-form";

import { QUOTE_SURCHARGE_LABELS as B } from "@/constants/labels-quote-shipping";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { lineFee, shippingFee, wholeOf } from "@/features/quote/shipping-fee-rules";

import { SurchargeInputCell } from "./SurchargeInputCell";
import { SurchargeTotals } from "./SurchargeTotals";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";

const C = B.columns;
const TH = "px-2 py-1.5 font-medium";
const TD = "px-2 py-1.5 align-top";
const NUM = `${TD} text-right tabular-nums font-[family-name:var(--font-mono)]`;
const vnd = (value: number) => formatMoney(value, "VND");

/**
 * VC-2 (14 BR-20 sửa 2026-12-01, HOP-DONG-API shipping-fee-2026-12-01 §1.6): the surcharge per carton of each line —
 * typed freely by Sales, no approval — and the shipping fee `F = Σ S_i × c_i` the server will put on the one SHIPPING_FEE
 * line. Decision 02/12/2026: no budget, no suggestion; the surcharges are typed by hand.
 */
export function SurchargeEditor({ form }: { form: UseFormReturn<QuoteFormValues> }) {
  const lines = useWatch({ control: form.control, name: "lines" }) ?? [];
  const errors = form.formState.errors.lines;
  const rows = lines.map((line, index) => ({
    index,
    sku: (line.sku ?? "").trim().toUpperCase(),
    cartons: wholeOf(line.cartons) ?? 0,
    surcharge: wholeOf(line.shippingSurchargePerCarton),
  }));
  const fee = shippingFee(rows.filter((row) => row.sku));

  return (
    <section aria-labelledby="quote-surcharge-title" className="space-y-2">
      <h3 id="quote-surcharge-title" className="text-ink-primary text-xs font-semibold">
        {B.title}
      </h3>
      <p className="text-ink-tertiary text-xs">{B.hint}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-[0.8125rem]">
          <caption className="sr-only">{B.title}</caption>
          <thead className="bg-bg-subtle text-ink-secondary border-y border-(--table-line) text-left">
            <tr>
              <th scope="col" className={TH}>
                {C.line}
              </th>
              <th scope="col" className={`${TH} text-right`}>
                {C.cartons}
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
            {rows.map((row) => (
              <tr key={row.index}>
                <th scope="row" className={`${TD} text-left font-normal`}>
                  <span className="text-ink-primary block">{row.index + 1}</span>
                  <span className="text-ink-tertiary block font-[family-name:var(--font-mono)] text-xs">
                    {row.sku || "—"}
                  </span>
                </th>
                <td className={NUM}>{formatNumber(row.cartons)}</td>
                <SurchargeInputCell
                  form={form}
                  index={row.index}
                  error={errors?.[row.index]?.shippingSurchargePerCarton?.message}
                />
                <td className={NUM}>
                  {row.surcharge !== null ? vnd(lineFee(row.surcharge, row.cartons)) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <SurchargeTotals fee={fee} anyLine={rows.some((row) => row.sku !== "")} />
    </section>
  );
}
