import { FEE_BEARER_LABELS, ORDER_CANCELLATION_FACT_LABELS } from "@/constants";
import { formatMoney } from "@/lib/format";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";

import { cancellationReasonLabel, parseCancellationReason } from "../../selectors";

import type { Order } from "../../types";

const L = ORDER_CANCELLATION_FACT_LABELS;

/**
 * Why the order was cancelled and what was agreed about its money (docs 17 §4.8, D46/D50). "Giữ lại từ tiền đã thu" and
 * "Phí thoả thuận" are two different amounts (decision Q2: collected money pays the agreed fee first, the rest is owed),
 * so they are never added up. A fact the BE leaves out is not shown, and nothing kept back is not a fact to list either.
 */
export function OrderCancellationPanel({
  order,
}: {
  order: Pick<Order, "cancellation" | "currency">;
}) {
  const { cancellation, currency } = order;
  if (!cancellation) return null;
  // The BE's `reason` is "CODE: note": only the note is shown, the code has its own label.
  const { note } = parseCancellationReason(cancellation.reason, cancellation.reasonCode);
  const bearer = cancellation.feeBearer;
  return (
    <DetailPanel id="cancellation" title={L.title}>
      <FactGrid columns={4}>
        {cancellation.reasonCode && (
          <Fact label={L.reason}>{cancellationReasonLabel(cancellation.reasonCode)}</Fact>
        )}
        {note && <Fact label={L.note}>{note}</Fact>}
        {cancellation.retainedAmount !== null && cancellation.retainedAmount > 0 && (
          <Fact label={L.retained}>{formatMoney(cancellation.retainedAmount, currency)}</Fact>
        )}
        {cancellation.feeAmount !== null && (
          <Fact label={L.fee}>{formatMoney(cancellation.feeAmount, currency)}</Fact>
        )}
        {(bearer === "COMPANY" || bearer === "CUSTOMER") && (
          <Fact label={FEE_BEARER_LABELS.legend}>{FEE_BEARER_LABELS.options[bearer]}</Fact>
        )}
        {cancellation.feeReason && <Fact label={L.feeReason}>{cancellation.feeReason}</Fact>}
        {cancellation.feeDetail && (
          <Fact label={L.feeDetail} wide>
            {cancellation.feeDetail}
          </Fact>
        )}
      </FactGrid>
    </DetailPanel>
  );
}
