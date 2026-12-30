import { CANCELLATION_REQUEST_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { Fact, FactGrid } from "@/components/shared/DetailPanel";
import { StatusDot } from "@/components/shared/StatusDot";

import { cancellationRequestDisplayStatus } from "../../cancellation-request-schemas";
import { cancellationReasonLabel } from "../../selectors";

import type { CancellationRequest } from "../../cancellation-request-schemas";

const L = CANCELLATION_REQUEST_LABELS.card;
/** The second line of a value: when it happened, under who did it. */
const NOTE = "text-ink-secondary block text-xs font-normal";

/** Who took a step and when. A name the BE leaves out is not replaced by an id: the time then stands alone. */
function StepFact({
  by,
  at,
  name,
  time,
}: {
  /** The label with a name, and the one for the time alone. */
  by: string;
  at: string;
  name: string | null | undefined;
  time: string;
}) {
  if (!name) return <Fact label={at}>{formatDateTime(time)}</Fact>;
  return (
    <Fact label={by}>
      {name}
      <span className={NOTE}>{formatDateTime(time)}</span>
    </Fact>
  );
}

/**
 * Một yêu cầu huỷ của khách: trạng thái (docs 17 §5.4), lý do + ghi chú khách nêu, ai gửi lúc nào, và khi đã quyết thì ai
 * quyết, ghi chú quyết định, phần trăm giữ lại. Chỉ hiển thị dữ liệu BE trả, không suy diễn; ô không có gì thì bỏ.
 */
export function CancellationRequestSummary({
  request,
  reasonSaid = false,
  feeSaid = false,
}: {
  request: CancellationRequest;
  /** The order's cancellation block right above already gives the reason and the customer's note. */
  reasonSaid?: boolean;
  /** The settlement right below gives the fee with its percentage. */
  feeSaid?: boolean;
}) {
  const percent = request.retainedPercent ?? 0;
  return (
    <div className="space-y-3">
      <StatusDot domain="order" status={cancellationRequestDisplayStatus(request.status)} />
      <FactGrid columns={4}>
        {!reasonSaid && <Fact label={L.reason}>{cancellationReasonLabel(request.reasonCode)}</Fact>}
        {!reasonSaid && request.note && <Fact label={L.customerNote}>{request.note}</Fact>}
        <StepFact
          by={L.requestedBy}
          at={L.requestedAt}
          name={request.requestedByName}
          time={request.requestedAt}
        />
        {request.decidedAt && (
          <StepFact
            by={L.decidedBy}
            at={L.decidedAt}
            name={request.decidedByName}
            time={request.decidedAt}
          />
        )}
        {request.decisionNote && <Fact label={L.decisionNote}>{request.decisionNote}</Fact>}
        {!feeSaid && percent > 0 && (
          <Fact label={L.retained}>{L.retainedPercent(String(percent))}</Fact>
        )}
      </FactGrid>
    </div>
  );
}
