"use client";

import { PRICING_ROUTE_LABELS as R } from "@/constants/labels-pricing-request-form";
import { formatNumber } from "@/lib/format";

import { OptionCombobox } from "@/components/shared/OptionCombobox";

import { comboText, producerOptions } from "./route-options";

import type { RoutingLine } from "../../types";

const TEXT = comboText(R.producer, R.producerPick, R.producerSearch, R.producerNone);

/** One line to route: what is printed, where its plates are, and the producer picked for it. */
export function RoutingLineRow({
  line,
  value,
  error,
  onChange,
}: {
  line: RoutingLine;
  value: string;
  error?: string;
  onChange: (producerId: string) => void;
}) {
  const options = producerOptions(line);
  const plate = line.plateSet;
  const plateText = !plate
    ? R.noPlate
    : plate.expired
      ? R.plateExpired
      : plate.holder
        ? R.plateAt(plate.holder.name)
        : R.noPlate;
  return (
    <tr className="border-border-subtle border-t align-top">
      <td className="py-2 pr-3 font-mono text-sm">{line.sku}</td>
      <td className="py-2 pr-3 text-sm">
        {line.productName ?? line.designName ?? ""}
        <span className="text-ink-tertiary block text-xs">
          {line.printMethodName}
          {line.colourCount != null && ` · ${R.colours(line.colourCount)}`} · {plateText}
        </span>
      </td>
      <td className="py-2 pr-3 text-right font-mono text-sm">{formatNumber(line.cartons)}</td>
      <td className="w-80 py-2">
        <OptionCombobox
          id={`producer-${line.lineId}`}
          text={TEXT}
          displayValue={options.find((option) => option.value === value)?.label ?? ""}
          options={options}
          hasError={!!error}
          onSelect={onChange}
          openOnClick
        />
        {error && (
          <p className="text-danger mt-1 text-xs" role="alert">
            {error}
          </p>
        )}
      </td>
    </tr>
  );
}
