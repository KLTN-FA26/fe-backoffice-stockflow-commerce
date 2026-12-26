import { QUOTE_PRICE_REVIEW_LABELS } from "@/constants";

import { ConfirmRows } from "@/components/shared/ConfirmDetails";
import { CELL } from "@/components/shared/column-helpers";

import { ZoneTag } from "./margin-cells";

import type { FlaggedPrice } from "./flagged-prices";

/** The prices below the floor or below cost, one row each, inside the approve dialog. */
export function FlaggedPrices({ prices }: { prices: readonly FlaggedPrice[] }) {
  return (
    <ConfirmRows
      label={QUOTE_PRICE_REVIEW_LABELS.approveDialog.flagged}
      rows={prices.map((row) => ({
        key: row.key,
        title: <span className={`${CELL.sku} break-all`}>{row.sku}</span>,
        sub: row.of,
        value: (
          <>
            <ZoneTag zone={row.zone} />
            <span className={CELL.number}>{row.price}</span>
          </>
        ),
        against: row.against,
      }))}
    />
  );
}
