import { PRICE_CHECK_VERDICT_LABELS } from "@/constants/labels-quote-costing";
import { QUOTE_DOCUMENT_LABELS as D } from "@/constants/labels-quote-document";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { QUOTE_PRICE_REVIEW_LABELS } from "@/constants/labels-quote-price-review";

import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { purchasabilityReason } from "@/features/quote/purchasability";

import { LinePrintFacts } from "@/components/backoffice/LinePrintFacts";
import { DOC_CELL } from "@/components/shared/DocumentTable";

import { SupplementBefore, SupplementRoleTag } from "../amendment/SupplementLineMarks";
import { LinePriceVerdictChip } from "../form/LinePriceVerdict";
import { lineFigures } from "./line-figures";
import { TaxCell } from "./TaxCell";

import type { SupplementRow } from "@/features/quote/supplement-selectors";
import type { PriceReview, QuoteLine } from "@/features/quote/types";
import type { GoodsVerdict } from "./line-figures";

const P = QUOTE_FORM_LABELS.cartonPrice;
const money = (value: number) => formatMoney(value, "VND");
const DASH = <span className={DOC_CELL.empty}>—</span>;

function ItemCell({ line, change }: { line: QuoteLine; change: SupplementRow | undefined }) {
  const name = line.designName ?? line.productName ?? null;
  const unsellable = purchasabilityReason(line.purchasability);
  return (
    <td className={DOC_CELL.td}>
      <span className="flex min-w-0 items-start gap-2">
        <span className={`${DOC_CELL.name} min-w-0`}>{name ?? line.sku}</span>
        {change && <SupplementRoleTag role={change.role} />}
      </span>
      <span className={DOC_CELL.sub}>
        {name && <span className={DOC_CELL.code}>{line.sku}</span>}
        {name && line.unitsPerCarton != null && " · "}
        {line.unitsPerCarton != null && (
          <span className="whitespace-nowrap">{D.packing(formatNumber(line.unitsPerCarton))}</span>
        )}
      </span>
      <LinePrintFacts print={line.print} />
      {change && (
        <SupplementBefore
          role={change.role}
          cartons={change.cartonsBefore}
          unitPrice={change.unitPriceBefore}
        />
      )}
      {/* 01 BR-04: a SKU that may not be sold any more says why, on its own line. */}
      {unsellable && (
        <span className="text-danger mt-0.5 block text-xs font-medium">
          {D.unsellable(unsellable)}
        </span>
      )}
    </td>
  );
}

function Verdict({ verdict }: { verdict: GoodsVerdict }) {
  return verdict === "ok" || verdict === "needsApproval" ? (
    <LinePriceVerdictChip verdict={verdict} />
  ) : (
    <LinePriceVerdictChip verdict="noPrice" label={PRICE_CHECK_VERDICT_LABELS[verdict]} />
  );
}

/** One carton's price (F3), the price of one piece under it, and whether it holds against its band (14 BR-10). */
function PriceCell({
  line,
  approved,
  verdict,
}: {
  line: QuoteLine;
  approved: PriceReview | null;
  verdict: GoodsVerdict | undefined;
}) {
  const figures = lineFigures(line);
  return (
    <td className={`${DOC_CELL.td} ${DOC_CELL.number}`}>
      {figures.cartonPrice != null ? money(figures.cartonPrice) : DASH}
      {figures.unitPrice != null && (
        <span className={DOC_CELL.sub}>{P.perUnit(money(figures.unitPrice))}</span>
      )}
      {/* A line drawn up before F3 has several breaks: the price is the one at its cartons, the breaks are listed. */}
      {line.tiers.length > 1 && (
        <span className={`${DOC_CELL.sub} whitespace-normal`}>
          {P.legacy}: {line.tiers.map((tier) => `≥${formatNumber(tier.minQuantity)}`).join(" · ")}{" "}
          thùng
        </span>
      )}
      {approved ? (
        <span
          className="text-positive-ink mt-0.5 block text-xs leading-4 font-medium"
          title={[
            approved.decidedByName,
            approved.decidedAt ? formatDateTime(approved.decidedAt) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        >
          {QUOTE_PRICE_REVIEW_LABELS.section.approved}
        </span>
      ) : (
        verdict && (
          <span className="mt-0.5 flex justify-end">
            <Verdict verdict={verdict} />
          </span>
        )
      )}
    </td>
  );
}

/** The goods of one line of the quote, read only: what, how many, at what price, its VAT and what it comes to. */
export function QuoteGoodsRow({
  line,
  approved,
  verdict,
  change,
}: {
  line: QuoteLine;
  /** The approval of this very revision's prices, when it has one. */
  approved: PriceReview | null;
  /** The check's word on this line; undefined when nothing checked it. */
  verdict: GoodsVerdict | undefined;
  /** On a supplementary quote: what it does with the order's line. */
  change?: SupplementRow;
}) {
  const figures = lineFigures(line);
  return (
    <tr>
      <td className={`${DOC_CELL.td} text-ink-secondary tabular-nums`}>{line.lineNo}</td>
      <ItemCell line={line} change={change} />
      <td className={`${DOC_CELL.td} ${DOC_CELL.number}`}>
        {figures.cartons != null ? D.cartons(formatNumber(figures.cartons)) : DASH}
        <span className={DOC_CELL.sub}>{D.units(formatNumber(figures.units))}</span>
      </td>
      <PriceCell line={line} approved={approved} verdict={verdict} />
      <TaxCell rate={line.taxRate} amount={figures.tax} />
      <td className={`${DOC_CELL.td} ${DOC_CELL.number} font-medium`}>
        {figures.total != null ? money(figures.total) : DASH}
      </td>
    </tr>
  );
}
