import { formatMoney } from "@/lib/format/money";

import { DOC_CELL } from "@/components/shared/DocumentTable";

/** The VAT of a row: its rate, and what it comes to under it. */
export function TaxCell({
  rate,
  amount,
}: {
  rate: number | null | undefined;
  amount: number | null | undefined;
}) {
  return (
    <td className={`${DOC_CELL.td} ${DOC_CELL.number}`}>
      {rate != null ? `${rate}%` : <span className={DOC_CELL.empty}>—</span>}
      {amount != null && <span className={DOC_CELL.sub}>{formatMoney(amount, "VND")}</span>}
    </td>
  );
}
