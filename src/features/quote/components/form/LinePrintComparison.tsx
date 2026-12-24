"use client";

import { useQuery } from "@tanstack/react-query";
import { GitCompare } from "lucide-react";

import { QUOTE_PERMISSIONS } from "@/constants";
import { PRINT_LAYOUT_LABELS } from "@/constants/labels-design-sales";
import { PLATE_WORK_LABELS } from "@/constants/labels-plate-work";
import { PRINT_DIFFERENCE_LABELS as D } from "@/constants/labels-quote-costing";
import { QUOTE_FORM_PRICING_LABELS as PL } from "@/constants/labels-quote-form-pricing";
import {
  PLATE_SET_DISPLAY_STATUS_LABELS,
  PLATE_SET_DISPLAY_STATUS_TONES,
} from "@/constants/plate-set";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { useCan } from "@/lib/auth";
import { ToneDot } from "@/components/shared/column-helpers";
import { StatusTag } from "@/components/shared/StatusTag";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { fetchLinePrintComparison, printComparisonKeys } from "../../print-comparison-api";
import { useQuote } from "../../queries";

import type { PrintDifference } from "@/constants/quote-costing";
import type { SalesComparison } from "../../print-comparison-schemas";

const C = PL.comparison;
type Side = NonNullable<SalesComparison["parent"]>;

const ROWS: { key: PrintDifference; label: string; read: (side: Side) => string | null }[] = [
  {
    key: "METHOD",
    label: D.METHOD,
    read: (s) => s.print?.methodName ?? s.print?.methodCode ?? null,
  },
  {
    key: "LAYOUT",
    label: D.LAYOUT,
    read: (s) => (s.print?.layout ? (PRINT_LAYOUT_LABELS[s.print.layout] ?? s.print.layout) : null),
  },
  { key: "COLOUR_COUNT", label: D.COLOUR_COUNT, read: (s) => num(s.print?.colourCount) },
  { key: "PLATE_COUNT", label: D.PLATE_COUNT, read: (s) => num(s.print?.plateCount) },
  {
    key: "INKS",
    label: D.INKS,
    read: (s) =>
      s.print?.inks
        ?.map((ink) => ink.name ?? ink.ref ?? ink.hex)
        .filter(Boolean)
        .join(", ") || null,
  },
];
const num = (value: number | null | undefined) => (value == null ? null : String(value));

/** The old SKU's plate set, read as everywhere else (`LinePlateChip`): an expired set in use reads "Hết hạn". */
function PlateStatus({ set }: { set: SalesComparison["parentPlateSets"][number] }) {
  if (set.status === "UNKNOWN") return null;
  const status = set.status === "IN_USE" && set.expired ? "EXPIRED" : set.status;
  return (
    <ToneDot
      tone={PLATE_SET_DISPLAY_STATUS_TONES[status]}
      label={PLATE_SET_DISPLAY_STATUS_LABELS[status]}
    />
  );
}

/**
 * "So sánh" under a line's SKU (C13), two separate parts: on a draft drawn up again from a quote, that quote's carton
 * price of the same SKU ("Giá lần trước"); and the SKU beside the one its design revises ("So với mã cũ", BE
 * `GET /quotes/lines/print-comparison`, print only, no cost). Nothing shows when the SKU revises nothing, there is no earlier price, or the read
 * fails - it is a help, not a step.
 */
export function LinePrintComparison({
  sku,
  previousQuoteId,
}: {
  sku: string;
  previousQuoteId?: string | null;
}) {
  const canRead = useCan(QUOTE_PERMISSIONS.read);
  const comparison = useQuery({
    queryKey: printComparisonKeys.sku(sku),
    queryFn: ({ signal }) => fetchLinePrintComparison(sku, signal),
    enabled: canRead && !!sku,
    retry: false,
    staleTime: 5 * 60_000,
  });
  const previous = useQuote(previousQuoteId, { enabled: canRead && !!previousQuoteId });
  const line = previous.data?.lines.find((item) => item.sku.toUpperCase() === sku.toUpperCase());
  const previousPrice = line?.acceptedCartonPrice ?? line?.cartonPrice ?? null;
  const data = comparison.isError ? undefined : comparison.data;
  const parent = data?.parent ?? null;
  if (!parent && previousPrice == null) return null;
  const differs = new Set(data?.differences ?? []);
  return (
    <Popover>
      <PopoverTrigger className="text-accent-text mt-1 inline-flex items-center gap-1 text-xs hover:underline">
        <GitCompare className="size-3" aria-hidden="true" />
        {C.open}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-96 text-xs">
        {previousPrice != null && (
          <p className="flex justify-between gap-2">
            <span className="text-ink-secondary">{C.lastPrice}</span>
            <span className="tabular-nums">{C.perCarton(formatMoney(previousPrice, "VND"))}</span>
          </p>
        )}
        {parent && data && (
          <table className="mt-2 w-full">
            <caption className="text-ink-secondary pb-1 text-left font-medium">{C.print}</caption>
            <thead className="text-ink-primary text-left">
              <tr>
                <th scope="col" className="py-1 font-semibold" />
                <th
                  scope="col"
                  className="py-1 font-semibold"
                >{`${C.previous} · ${parent.sku}`}</th>
                <th scope="col" className="py-1 font-semibold">
                  {C.current}
                </th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.key}>
                  <th scope="row" className="text-ink-secondary py-0.5 pr-2 text-left font-normal">
                    {row.label}
                  </th>
                  <td className="py-0.5 pr-2">{row.read(parent) ?? "—"}</td>
                  <td className="py-0.5">
                    <span className="inline-flex items-center gap-1">
                      {row.read(data.current) ?? "—"}
                      {differs.has(row.key) && <StatusTag tone="warning">{C.changed}</StatusTag>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {parent && differs.size === 0 && <p className="text-ink-secondary">{C.same}</p>}
        {data && data.parentPlateSets.length > 0 && (
          <div className="space-y-1">
            <p className="text-ink-secondary font-medium">{C.plateSets}</p>
            <ul className="space-y-0.5">
              {data.parentPlateSets.map((set) => (
                <li key={set.id} className="flex flex-wrap items-center gap-1">
                  <PlateStatus set={set} />
                  <span>{C.plateCount(set.plateCount)}</span>
                  {set.holderName && <span className="text-ink-secondary">{set.holderName}</span>}
                  {set.keepUntil && (
                    <span className="text-ink-secondary">
                      {PLATE_WORK_LABELS.keepUntil(formatDate(set.keepUntil))}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
