"use client";

import { useRouter } from "next/navigation";
import { Controller } from "react-hook-form";

import { ADMIN_ROUTES } from "@/constants";

import { COSTING_LABELS, COSTING_LIMITS } from "@/constants/labels-cost-pricing";
import { formatNumber } from "@/lib/format/number";
import { FORM_BAR_ACTION_CLASS, FormBottomBar } from "@/components/backoffice/FormBottomBar";
import { DatePicker } from "@/components/shared/DatePicker";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { FormErrorNotice } from "@/components/shared/FormErrorNotice";
import { FormField } from "@/components/shared/FormField";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Textarea } from "@/components/ui/textarea";

import { MONO } from "../shared";
import { LastCostHint } from "./LastCostHint";
import { useCostEntryForm } from "./useCostEntryForm";

import type { CostingFacts } from "../../types";

const E = COSTING_LABELS.entry;
const HEAD = "text-ink-primary px-4 py-2 text-xs font-semibold whitespace-nowrap";
const TD = "px-4 py-2";

/**
 * The Accountant's entry for one pricing request (HOP-DONG-API §4.2): ONE unit cost per line, VND per piece, freight
 * included (decision 18/12/2026: freight is priced outside the system and folded in), tied to no warehouse (owner
 * 20/12); then the validity (blank = the policy's days) and a note. The error on top, Cancel / Save in the bottom
 * bar, as every form.
 */
export function CostEntryForm({ facts }: { facts: CostingFacts }) {
  const router = useRouter();
  const { form, error, isPending, submit, today } = useCostEntryForm(facts);
  const { errors } = form.formState;
  const rows = form.getValues("lines");
  const cartonsOf = (lineId: string) => facts.lines.find((l) => l.lineId === lineId)?.cartons ?? 0;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <FormErrorNotice message={error} />
      <DetailPanel title={E.title} description={E.unitCostHint} flush>
        <div className="divide-y divide-(--table-line)">
          {/* One row per line, the quote form's table rhythm: header bar, numbers right-aligned, the input right. The panel
              is the table's frame. */}
          <div className="overflow-x-auto">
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
                      className={`${TD} ${MONO} text-right text-[0.8125rem] leading-9 font-medium tabular-nums`}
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
          <div className="grid grid-cols-2 gap-3 p-4">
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
                className={FORM_TEXTAREA_CLASS}
                {...form.register("note")}
              />
            </FormField>
          </div>
        </div>
      </DetailPanel>
      <FormBottomBar>
        <button
          type="button"
          className={`border ${FORM_BAR_ACTION_CLASS.outline}`}
          onClick={() => router.push(ADMIN_ROUTES.pricingRequests.awaitingCost)}
        >
          {E.back}
        </button>
        <button
          type="submit"
          className={FORM_BAR_ACTION_CLASS.primary}
          disabled={isPending || !form.formState.isValid}
        >
          {isPending ? E.saving : E.save}
        </button>
      </FormBottomBar>
    </form>
  );
}
