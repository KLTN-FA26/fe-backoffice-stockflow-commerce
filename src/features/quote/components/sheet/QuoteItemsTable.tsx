import { QUOTE_DOCUMENT_LABELS as D } from "@/constants/labels-quote-document";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import { feePlaces } from "@/lib/domain/fee-places";

import { plateCheckOf, plateChecksWithoutFee } from "@/features/quote/plate-work-selectors";
import { displayedPriceCheck } from "@/features/quote/selectors";
import { supplementSummary } from "@/features/quote/supplement-selectors";

import { DOC_GROUP_CLASS, DocumentTable } from "@/components/shared/DocumentTable";

import { SupplementRemovedRows } from "../amendment/SupplementRemovedRows";
import { goodsVerdict } from "./line-figures";
import { QuoteFeeRow, UnchargedPlateRow } from "./QuoteFeeRow";
import { QuoteGoodsRow } from "./QuoteGoodsRow";

import type { DocumentTableColumn } from "@/components/shared/DocumentTable";
import type { Quote } from "@/features/quote/types";

/** The form's columns without what only pricing needs (floor, suggestion). */
const COLUMNS: readonly DocumentTableColumn[] = [
  { key: "no", label: D.columns.no, width: "w-11" },
  { key: "item", label: D.columns.item },
  { key: "quantity", label: D.columns.quantity, width: "w-32", align: "right" },
  { key: "price", label: D.columns.price, width: "w-44", align: "right" },
  { key: "tax", label: D.columns.tax, width: "w-36", align: "right" },
  { key: "amount", label: D.columns.amount, width: "w-44", align: "right" },
];

/** The order lines a supplementary quote takes off; none on any other quote. */
const removedLines = ({ supplement }: Quote) =>
  supplement?.kind === "SUPPLEMENT"
    ? supplement.removals.map(({ cartonsBefore, unitPriceBefore, ...line }) => ({
        ...line,
        cartons: cartonsBefore,
        unitPrice: unitPriceBefore,
      }))
    : [];

/**
 * Goods and fees of a quote in ONE table (owner 30/12/2026), each product with its fees right under it, as on the form
 * and on the PDF the customer gets. Every figure is the BE's. A draft reads the live plate check, a sent quote the one
 * frozen at its send. A supplementary quote says beside each product what it does with that line of the order, and ends
 * with the lines it takes off (flow audit 2026-12-03 §6).
 */
export function QuoteItemsTable({ quote }: { quote: Quote }) {
  const { lines, fees } = quote;
  const uncharged = plateChecksWithoutFee(quote);
  const feesAt = feePlaces(lines, fees);
  const unchargedAt = feePlaces(lines, uncharged);
  const { lines: checked } = displayedPriceCheck(quote);
  const verdicts = new Map(checked.map((line) => [line.lineNo, goodsVerdict(line)]));
  const changes = new Map(supplementSummary(quote)?.rows.map((row) => [row.key, row]));
  const review = quote.priceReview;
  const approved =
    review?.revision === quote.revision && review.outcome === "APPROVED" ? review : null;

  const feeRows = (indexes: readonly number[], named = false) =>
    indexes.flatMap((index) => {
      const fee = fees[index];
      if (!fee) return [];
      const check = plateCheckOf(quote, fee);
      return [
        <QuoteFeeRow
          key={fee.id}
          fee={fee}
          check={check}
          needsApproval={quote.status === "DRAFT" && !approved && check?.needsApproval === true}
          named={named}
        />,
      ];
    });
  const unchargedRows = (indexes: readonly number[], named = false) =>
    indexes.flatMap((index) => {
      const check = uncharged[index];
      return check
        ? [<UnchargedPlateRow key={`plate-${check.sku}`} check={check} named={named} />]
        : [];
    });

  return (
    <section aria-label={D.lines(lines.length)}>
      <DocumentTable
        caption={QUOTE_FORM_LABELS.lines.caption}
        columns={COLUMNS}
        minWidth="min-w-[56rem]"
      >
        {lines.map((line, index) => (
          <tbody key={line.id} className={DOC_GROUP_CLASS}>
            <QuoteGoodsRow
              line={line}
              approved={approved}
              verdict={verdicts.get(line.lineNo)}
              change={changes.get(line.id)}
            />
            {feeRows(feesAt.ofLine.get(index) ?? [])}
            {unchargedRows(unchargedAt.ofLine.get(index) ?? [])}
          </tbody>
        ))}
        {feesAt.rest.length + unchargedAt.rest.length > 0 && (
          <tbody className={DOC_GROUP_CLASS}>
            {feeRows(feesAt.rest, true)}
            {unchargedRows(unchargedAt.rest, true)}
          </tbody>
        )}
        <SupplementRemovedRows lines={removedLines(quote)} columns={COLUMNS.length} />
      </DocumentTable>
    </section>
  );
}
