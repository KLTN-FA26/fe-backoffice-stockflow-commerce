"use client";

import { useWatch } from "react-hook-form";

import { DOC_GROUP_CLASS } from "@/components/shared/DocumentTable";

import { CartonSurchargeRow } from "./CartonSurchargeRow";
import { PlateCheckRow } from "./PlateFeeFacts";
import { PlateFeeRow } from "./PlateFeeRow";
import { QuoteLineRow } from "./QuoteLineRow";
import { useCartonSurcharge } from "./useCartonSurcharge";

import type { PlateFeeCheck, QuoteFormValues, QuoteLine } from "@/features/quote/types";
import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { LinePriceCheck } from "./useLinePriceCheck";

/**
 * One line of the quote with what is charged for it, together (owner 30/12/2026): the goods, their plate fee under them,
 * then the surcharge per carton. A SKU whose plates are used again, or cannot be decided yet, has a read-only fee row.
 */
export function QuoteLineGroup({
  form,
  index,
  saved,
  check,
  plates,
  plateCheck,
  previousQuoteId,
  tag,
  lead,
  onRemove,
}: {
  form: UseFormReturn<QuoteFormValues>;
  index: number;
  saved: QuoteLine | undefined;
  check: LinePriceCheck;
  /** The plate fees of the line's SKU, by their index in the form (one per SKU; none when the line's fee stands above). */
  plates: readonly number[];
  /** The BE's decision on the SKU's plates at the last save. */
  plateCheck: PlateFeeCheck | undefined;
  previousQuoteId?: string | null;
  tag?: ReactNode;
  lead?: ReactNode;
  onRemove?: () => void;
}) {
  const surcharge = useCartonSurcharge(form, index);
  const [sku, cartons] = useWatch({
    control: form.control,
    name: [`lines.${index}.sku`, `lines.${index}.cartons`],
  });
  return (
    <tbody className={DOC_GROUP_CLASS}>
      <QuoteLineRow
        form={form}
        index={index}
        saved={saved}
        check={check}
        previousQuoteId={previousQuoteId}
        tag={tag}
        lead={lead}
        onAddSurcharge={surcharge.shown ? undefined : surcharge.open}
        onRemove={onRemove}
      />
      {plates.map((plate) => (
        <PlateFeeRow key={plate} form={form} index={plate} sku={sku} check={plateCheck} />
      ))}
      {plates.length === 0 && plateCheck && <PlateCheckRow check={plateCheck} />}
      {surcharge.shown && (
        <CartonSurchargeRow
          form={form}
          index={index}
          cartons={cartons}
          taxRate={saved?.taxRate ?? null}
          autoFocus={surcharge.asked}
          onRemove={surcharge.close}
        />
      )}
    </tbody>
  );
}
