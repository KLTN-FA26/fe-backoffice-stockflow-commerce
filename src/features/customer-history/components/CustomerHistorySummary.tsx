import { CUSTOMER_HISTORY_LABELS } from "@/constants/labels-customer-history";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";

import type { CustomerHistory } from "../types";

const L = CUSTOMER_HISTORY_LABELS.summary;
const NUM = "tabular-nums";
const NONE = <span className="text-ink-tertiary font-normal">—</span>;

/** The card's figures as the BE works them out when opened (BE `Summary`): nothing derived on the FE. */
export function CustomerHistorySummary({
  title,
  history,
  showOverdue,
}: {
  title: string;
  history: CustomerHistory;
  /** Off where the page around it already says what is overdue. */
  showOverdue: boolean;
}) {
  return (
    <DetailPanel title={title}>
      <FactGrid columns={showOverdue ? 4 : 3}>
        <Fact label={L.completedOrders}>
          <span className={NUM}>{formatNumber(history.completedOrders)}</span>
        </Fact>
        <Fact label={L.revenue12m}>
          <span className={NUM}>{formatMoney(history.revenue12m, "VND")}</span>
          <span className="text-ink-tertiary block text-xs font-normal">{L.revenueHint}</span>
        </Fact>
        <Fact label={L.firstOrderAt}>
          {history.firstOrderAt ? (
            <span className={NUM}>{formatDate(history.firstOrderAt)}</span>
          ) : (
            NONE
          )}
        </Fact>
        <Fact label={L.latestOrderAt}>
          {history.latestOrderAt ? (
            <span className={NUM}>{formatDate(history.latestOrderAt)}</span>
          ) : (
            NONE
          )}
        </Fact>
        {showOverdue && (
          <Fact label={L.overdue}>
            {history.hasOverdue ? (
              <span className={`text-danger ${NUM}`}>
                {formatMoney(history.overdueAmount, "VND")}
              </span>
            ) : (
              <span className="text-ink-tertiary font-normal">{L.noOverdue}</span>
            )}
          </Fact>
        )}
        <Fact label={L.failedDeliveries}>
          <span className={NUM}>{formatNumber(history.failedDeliveries)}</span>
        </Fact>
        <Fact label={L.returns}>
          <span className={NUM}>{formatNumber(history.returns)}</span>
        </Fact>
      </FactGrid>
    </DetailPanel>
  );
}
