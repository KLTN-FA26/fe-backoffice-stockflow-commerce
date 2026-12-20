"use client";

import { Controller } from "react-hook-form";

import { COSTING_LABELS, COSTING_LIMITS } from "@/constants/labels-cost-pricing";
import { formatNumber } from "@/lib/format/number";
import { DatePicker } from "@/components/shared/DatePicker";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { FormField } from "@/components/shared/FormField";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import { MONO } from "../shared";
import { LastCostHint } from "./LastCostHint";
import { useCostEntryForm } from "./useCostEntryForm";

import type { CostingFacts } from "../../types";

const E = COSTING_LABELS.entry;
const HEAD = "text-ink-primary px-3 py-2 text-[0.8125rem] font-semibold whitespace-nowrap";
const TD = "px-3 py-2";

/**
 * The Accountant's entry for one pricing request (HOP-DONG-API §4.2): ONE unit cost per line, VND per piece, freight
 * included (decision 18/12/2026: freight is priced outside the system and folded in), on the route locked; then the
 * validity (blank = the policy's days) and a note. No "từ N thùng" breaks any more.
 */
export function CostEntryForm({ facts }: { facts: CostingFacts }) {
  const { form, error, isPending, submit, today } = useCostEntryForm(facts);
  const { errors } = form.formState;
  const rows = form.getValues("lines");
  const cartonsOf = (lineId: string) => facts.lines.find((l) => l.lineId === lineId)?.cartons ?? 0;

  return (
    <DetailPanel title={E.title} description={E.unitCostHint}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {/* One row per line, the quote form's table rhythm: header bar, numbers right-aligned, the input right. */}
        <div className="border-border-default overflow-hidden rounded-(--section-radius) border">
          <table className="w-full text-sm">
            <thead className="bg-bg-subtle border-b border-(--table-line) text-left">
              <tr>
                <th scope="col" className={HEAD}>
                  {E.sku}
                </th>
                <th scope="col" className={`${HEAD} w-32 text-right`}>
                  {E.cartons}
                </th>
                <th scope="col" className={`${HEAD} w-64`}>
                  {E.unitCost}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-(--table-line)">
              {rows.map((row, i) => (
                <tr key={row.lineId} className="align-top">
                  <td className={`${TD} ${MONO} text-[0.8125rem] leading-9 font-medium`}>
                    {row.sku}
                  </td>
                  <td
                    className={`${TD} ${MONO} text-right text-[0.8125rem] leading-9 tabular-nums`}
                  >
                    {formatNumber(cartonsOf(row.lineId))}
                  </td>
                  <td className={`${TD} space-y-1`}>
                    <Controller
                      control={form.control}
                      name={`lines.${i}.unitCost`}
                      render={({ field }) => (
                        <MoneyInput
                          id={`cost-line-${row.lineId}`}
                          aria-label={E.lineLabel(row.sku)}
                          aria-invalid={!!errors.lines?.[i]?.unitCost}
                          value={field.value}
                          onChange={field.onChange}
                          suffix={E.suffix}
                        />
                      )}
                    />
                    {errors.lines?.[i]?.unitCost && (
                      <p className="text-danger text-xs">{errors.lines[i]?.unitCost?.message}</p>
                    )}
                    <LastCostHint
                      sku={row.sku}
                      cartons={cartonsOf(row.lineId)}
                      onUse={(digits) =>
                        form.setValue(`lines.${i}.unitCost`, digits, { shouldValidate: true })
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField
            id="cost-valid-until"
            label={E.validUntil}
            hint={E.validityHint}
            error={errors.validUntil?.message}
          >
            <Controller
              control={form.control}
              name="validUntil"
              render={({ field }) => (
                <DatePicker
                  id="cost-valid-until"
                  value={field.value}
                  onChange={field.onChange}
                  min={today}
                  clearable
                  quickKind="future"
                />
              )}
            />
          </FormField>
          <FormField id="cost-note" label={E.note} error={errors.note?.message}>
            <Textarea
              id="cost-note"
              rows={2}
              maxLength={COSTING_LIMITS.noteMax + 1}
              {...form.register("note")}
            />
          </FormField>
        </div>
        {error && (
          <Notice tone="danger" live>
            {error}
          </Notice>
        )}
        <div className="flex justify-end">
          <Button type="submit" disabled={isPending || !form.formState.isValid}>
            {E.save}
          </Button>
        </div>
      </form>
    </DetailPanel>
  );
}
