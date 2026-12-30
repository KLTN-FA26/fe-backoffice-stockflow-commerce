"use client";

import { useWatch } from "react-hook-form";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import { formatMoney } from "@/lib/format/money";

import { Button } from "@/components/ui/button";

import { LINE_CHIP } from "./line-cell-classes";
import { SuggestedCell } from "./LinePriceReference";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";
import type { LinePriceCheck } from "./useLinePriceCheck";

const P = QUOTE_FORM_LABELS.cartonPrice;

/** The suggestion of a line and, where it is the way on (the price is blank or below the floor), the button typing it in. */
export function SuggestedPriceCell({
  form,
  index,
  check,
}: {
  form: UseFormReturn<QuoteFormValues>;
  index: number;
  check: LinePriceCheck;
}) {
  const field = `lines.${index}.cartonPrice` as const;
  const blank = !/^\d+$/.test(useWatch({ control: form.control, name: field }) ?? "");
  const { suggested } = check;
  const offered = suggested !== null && (blank || check.verdict === "needsApproval");
  if (!offered) return <SuggestedCell check={check} />;
  const name = P.fromReference(formatMoney(suggested, "VND"));
  return (
    <SuggestedCell
      check={check}
      action={
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            className={LINE_CHIP}
            aria-label={name}
            title={name}
            onClick={() =>
              form.setValue(field, String(suggested), { shouldDirty: true, shouldValidate: true })
            }
          >
            {P.suggest}
          </Button>
        </div>
      }
    />
  );
}
