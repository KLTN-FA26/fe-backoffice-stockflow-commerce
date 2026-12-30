import { QUOTE_DOCUMENT_LABELS as D } from "@/constants/labels-quote-document";
import { QUOTE_FEE_KIND_LABELS } from "@/constants/labels-quote-pricing";

import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { PlateWork } from "@/components/backoffice/PlateWork";
import { DOC_CELL } from "@/components/shared/DocumentTable";

import { LinePriceVerdictChip } from "../form/LinePriceVerdict";
import { TaxCell } from "./TaxCell";

import type { PlateFeeCheck, QuoteFee } from "@/features/quote/types";
import type { ReactNode } from "react";

const money = (value: number) => formatMoney(value, "VND");
const DASH = <span className={DOC_CELL.empty}>—</span>;

/** First cells of a fee: no line number, its kind, and small under it what it is made of. */
function FeeName({
  kind,
  sku,
  children,
}: {
  kind: string;
  sku?: string | null;
  children?: ReactNode;
}) {
  return (
    <>
      <td className={DOC_CELL.td} />
      <th scope="row" className={`${DOC_CELL.td} text-ink-primary text-left font-normal`}>
        {kind}
        {sku && <span className={`${DOC_CELL.sub} ${DOC_CELL.code}`}>{sku}</span>}
        {children && <div className="mt-0.5 text-xs leading-4">{children}</div>}
      </th>
    </>
  );
}

/**
 * One fee of the quote, under the product it is charged for, in the goods' own columns: a plate fee with its plate work
 * (what is made, how many plates, the price of one), a surcharge as cartons × amount per carton with the reason the
 * customer reads (pricing plan §4). Any other fee is one item.
 */
export function QuoteFeeRow({
  fee,
  check,
  needsApproval = false,
  named = false,
}: {
  fee: QuoteFee;
  /** The plates behind a plate fee: the live check of a draft, the one frozen at the send of a sent quote. */
  check: PlateFeeCheck | null;
  /** Below its floor: the fee may be all that sends the quote to the Sales Manager, so it says so as a line does. */
  needsApproval?: boolean;
  /** The fee stands apart from its product: it names the SKU. */
  named?: boolean;
}) {
  const perCarton = fee.kind === "CARTON_SURCHARGE" ? fee.cartonSurchargePerCarton : null;
  const price = perCarton ?? fee.amount;
  return (
    <tr>
      <FeeName kind={QUOTE_FEE_KIND_LABELS[fee.kind]} sku={named ? fee.sku : null}>
        {check ? (
          <PlateWork work={check} quiet />
        ) : (
          fee.reason && <span className="text-ink-secondary break-words">{fee.reason}</span>
        )}
      </FeeName>
      <td className={`${DOC_CELL.td} ${DOC_CELL.number}`}>
        {perCarton != null && fee.cartons != null ? D.cartons(formatNumber(fee.cartons)) : D.once}
      </td>
      <td className={`${DOC_CELL.td} ${DOC_CELL.number}`}>
        {price != null ? money(price) : DASH}
        {needsApproval && (
          <span className="mt-0.5 flex justify-end">
            <LinePriceVerdictChip verdict="needsApproval" />
          </span>
        )}
      </td>
      <TaxCell rate={fee.taxRate} amount={fee.tax} />
      <td className={`${DOC_CELL.td} ${DOC_CELL.number}`}>
        {fee.amount != null ? (
          money(fee.amount)
        ) : (
          <span className="text-warning-ink">{D.notEntered}</span>
        )}
      </td>
    </tr>
  );
}

/** A SKU whose plates cost the customer nothing on this quote (used again), or wait for a price or a decision. */
export function UnchargedPlateRow({
  check,
  named = false,
}: {
  check: PlateFeeCheck;
  named?: boolean;
}) {
  return (
    <tr>
      <FeeName kind={QUOTE_FEE_KIND_LABELS.PLATE_FEE} sku={named ? check.sku : null}>
        <PlateWork work={check} quiet />
      </FeeName>
      <td className={DOC_CELL.td} colSpan={3} />
      <td className={`${DOC_CELL.td} ${DOC_CELL.number} text-ink-secondary`}>
        {check.decision === "REFUSED" ? D.notCharged : "—"}
      </td>
    </tr>
  );
}
