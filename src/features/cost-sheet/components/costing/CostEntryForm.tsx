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
        <ul className="space-y-3">
          {rows.map((row, i) => (
            <li key={row.lineId} className="grid grid-cols-[minmax(0,1fr)_14rem] items-start gap-3">
              <div className="min-w-0 pt-1.5">
                <p className={`${MONO} text-[0.8125rem] font-medium`}>{row.sku}</p>
                <p className="text-ink-tertiary text-xs tabular-nums">
                  {COSTING_LABELS.facts.totalCartons(formatNumber(cartonsOf(row.lineId)))}
                </p>
              </div>
              <div className="space-y-1">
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
              </div>
            </li>
          ))}
        </ul>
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
