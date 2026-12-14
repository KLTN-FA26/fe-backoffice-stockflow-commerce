import { FAILURE_CASE_LABELS } from "@/constants";
import { formatDate } from "@/lib/format/date";

import { failureReasonLabel } from "../delivery-failure/DeliveryFailureStatus";

import type { ReactNode } from "react";
import type { DeliveryFailureCase } from "../../delivery-failure-schemas";

const F = FAILURE_CASE_LABELS.facts;

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-ink-secondary">{term}</dt>
      <dd className="text-ink-primary break-words">{children}</dd>
    </>
  );
}

/**
 * Thông số một ca P7 (docs 17 §4.15 bước 61–66): lý do tài xế ghi (chỉ là thông tin ban đầu), ngày giao thất bại lần đầu,
 * hạn khách trả lời (không reset — GT-4), hàng hoàn đã nhập kho chưa, nhóm lỗi Sale ghi, kết thúc. Ô không có giá trị thì
 * bỏ (backoffice-erp-ui 11c).
 */
export function FailureCaseFacts({ failure }: { failure: DeliveryFailureCase }) {
  const closed = failure.closedReason
    ? (FAILURE_CASE_LABELS.closedReasons[failure.closedReason] ?? null)
    : null;
  const open = failure.status !== "REDELIVERED" && failure.status !== "CANCELLED";
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[0.8125rem]">
      <Fact term={F.reason}>{failureReasonLabel(failure.failureReason)}</Fact>
      {failure.failureNote && <Fact term={F.note}>{failure.failureNote}</Fact>}
      {failure.firstFailedOn && (
        <Fact term={F.firstFailedOn}>
          <span className="tabular-nums">{formatDate(failure.firstFailedOn)}</span>
        </Fact>
      )}
      {open && failure.replyDueOn && (
        <Fact term={F.replyDueOn}>
          <span className={failure.overdue ? "text-danger tabular-nums" : "tabular-nums"}>
            {formatDate(failure.replyDueOn)}
          </span>
          {failure.overdue && (
            <span className="text-ink-secondary block text-xs">
              {FAILURE_CASE_LABELS.overdueHint}
            </span>
          )}
        </Fact>
      )}
      {open && <Fact term={F.goods}>{failure.goodsBack ? F.goodsBack : F.goodsOnTheWay}</Fact>}
      {failure.faultGroup && (
        <Fact term={F.faultGroup}>{FAILURE_CASE_LABELS.faultGroups[failure.faultGroup]}</Fact>
      )}
      {closed && <Fact term={F.closedReason}>{closed}</Fact>}
    </dl>
  );
}
