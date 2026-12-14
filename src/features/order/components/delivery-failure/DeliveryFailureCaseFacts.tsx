import {
  DELIVERY_FAILURE_CASE_LABELS,
  DELIVERY_FAILURE_LABELS,
  REDELIVERY_LABELS,
} from "@/constants";
import { formatDateTime } from "@/lib/format/date";

import {
  caseStock,
  decisionLastDay,
  notStockedCartons,
  quarantinedCartons,
  showsDecisionNote,
} from "../../delivery-failure-display";

import { failureReasonLabel } from "./DeliveryFailureStatus";

import type { ReactNode } from "react";
import type { DeliveryFailureCase } from "../../delivery-failure-schemas";

const L = DELIVERY_FAILURE_CASE_LABELS;
const S = DELIVERY_FAILURE_LABELS.section;

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-ink-secondary">{term}</dt>
      <dd className="text-ink-primary break-words">{children}</dd>
    </>
  );
}

function Meta({ children }: { children: ReactNode }) {
  return <span className="text-ink-tertiary tabular-nums">{children}</span>;
}

/**
 * Thông số của một ca (§2.B): lý do bên vận chuyển báo, hàng về kho nào / khi nào, hạn khách trả lời, đủ hàng để giao lại chưa,
 * quyết định của Sale (nguyên nhân Sale ghi khác lý do bên vận chuyển báo), release và giao lại. Chỉ hiển thị.
 */
export function DeliveryFailureCaseFacts({ failure }: { failure: DeliveryFailureCase }) {
  const lastDay = decisionLastDay(failure.decisionDueAt);
  const stock = caseStock(failure);
  const notStocked = notStockedCartons(failure);
  const quarantined = quarantinedCartons(failure);
  const reason =
    failure.failureReason === "OTHER" && failure.failureNote
      ? L.carrierFaultNote
      : failureReasonLabel(failure.failureReason);
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[0.8125rem]">
      <Fact term={DELIVERY_FAILURE_LABELS.columns.reason}>{reason}</Fact>
      {failure.failureNote && <Fact term={S.failureNote}>{failure.failureNote}</Fact>}
      {failure.openedAt && (
        <Fact term={L.openedAt}>
          <span className="tabular-nums">{formatDateTime(failure.openedAt)}</span>
        </Fact>
      )}
      {failure.goodsBackAt && (
        <Fact term={L.warehouse}>
          {failure.warehouseName ?? failure.warehouseCode ?? "—"}{" "}
          <Meta>· {L.goodsBackAt(formatDateTime(failure.goodsBackAt))}</Meta>
        </Fact>
      )}
      {lastDay && (
        <Fact term={L.due}>
          <span className="tabular-nums">{L.dueValue(lastDay, failure.replyDays)}</span>
          {!failure.contractHasFailedDeliveryClause && <Meta> {L.dueDefault}</Meta>}
        </Fact>
      )}
      {failure.lines.length > 0 && (
        <Fact term={L.stock}>
          <span className="tabular-nums">{S.units(stock.units, stock.held)}</span>
          {failure.status === "REDELIVERY" && !failure.releasedAt && (
            <Meta>
              {" · "}
              {failure.readyForRelease ? L.stockReady : L.stockShort(stock.held, stock.units)}
            </Meta>
          )}
          {notStocked > 0 && <Meta> · {L.notStocked(notStocked)}</Meta>}
          {quarantined > 0 && <Meta> · {L.quarantined(quarantined)}</Meta>}
        </Fact>
      )}
      {failure.decidedCause && (
        <Fact term={L.decidedCause}>{failureReasonLabel(failure.decidedCause)}</Fact>
      )}
      {failure.redeliveryMode && (
        <Fact term={L.mode}>
          {failure.redeliveryMode === "OWN_TRIP"
            ? REDELIVERY_LABELS.modeOnCase.OWN_TRIP
            : REDELIVERY_LABELS.modeOnCase.WITH_NEXT_BATCH(failure.travelsWithBatchSeq)}
        </Fact>
      )}
      {failure.decidedAt && (
        <Fact term={S.decidedBy}>
          {failure.decidedByName ?? "—"}
          <Meta>{` · ${S.decidedAt(formatDateTime(failure.decidedAt))}`}</Meta>
        </Fact>
      )}
      {showsDecisionNote(failure) && <Fact term={S.decisionNote}>{failure.decisionNote}</Fact>}
      {failure.releasedAt && (
        <Fact term={S.releasedBy}>
          {failure.releasedByName ?? "—"}
          <Meta>{` · ${formatDateTime(failure.releasedAt)}`}</Meta>
        </Fact>
      )}
      {failure.redeliveredAt && (
        <Fact term={L.status.redelivered}>
          <Meta>{L.redelivered(formatDateTime(failure.redeliveredAt))}</Meta>
        </Fact>
      )}
    </dl>
  );
}
