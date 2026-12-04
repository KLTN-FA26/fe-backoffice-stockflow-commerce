"use client";

import { useWatch } from "react-hook-form";

import { CARTON_SURCHARGE_LABELS as C } from "@/constants/labels-quote-pricing";

import { CartonSurchargeRow } from "./CartonSurchargeRow";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";

const TH = "px-2 py-1.5 font-medium";

/**
 * "Phụ phí đơn ít thùng" — pricing plan 2026-12-03 §4, flow audit round 2 B4: per line a surcharge per carton
 * (e.g. an order of few cartons) and the reason the customer reads, both or neither. On save the BE derives one
 * CARTON_SURCHARGE fee line per SKU from them; this is not the shipping surcharge (that one makes the shipping fee).
 */
export function CartonSurchargeEditor({ form }: { form: UseFormReturn<QuoteFormValues> }) {
  const lines = useWatch({ control: form.control, name: "lines" }) ?? [];
  const rows = lines
    .map((line, index) => ({ index, sku: (line.sku ?? "").trim(), cartons: line.cartons }))
    .filter((row) => row.sku !== "");
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="quote-carton-surcharge-title" className="space-y-2">
      <h3 id="quote-carton-surcharge-title" className="text-ink-primary text-xs font-semibold">
        {C.title}
      </h3>
      <p className="text-ink-tertiary text-xs">
        {C.hint} {C.derived}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-[0.8125rem]">
          <caption className="sr-only">{C.title}</caption>
          <thead className="bg-bg-subtle text-ink-secondary border-y border-(--table-line) text-left">
            <tr>
              <th scope="col" className={TH}>
                {C.columns.line}
              </th>
              <th scope="col" className={`${TH} text-right`}>
                {C.columns.cartons}
              </th>
              <th scope="col" className={TH}>
                {C.columns.perCarton}
              </th>
              <th scope="col" className={TH}>
                {C.columns.reason}
              </th>
              <th scope="col" className={`${TH} text-right`}>
                {C.columns.amount}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-(--table-line)">
            {rows.map((row) => (
              <CartonSurchargeRow
                key={row.index}
                form={form}
                index={row.index}
                sku={row.sku}
                cartons={row.cartons}
              />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
