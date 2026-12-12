import { activeDecision, allowedFailureCaseActions } from "../../failure-case-lifecycle";

import { FailureCaseFacts } from "./FailureCaseFacts";
import { FailureCaseHeader } from "./FailureCaseHeader";
import { FailureDecisionAction } from "./FailureDecisionAction";
import { FailureDecisionHistory } from "./FailureDecisionHistory";
import { WithdrawDecisionAction } from "./WithdrawDecisionAction";

import type { PermissionCode } from "@/lib/auth";
import type { DeliveryFailureCase } from "../../delivery-failure-schemas";

/**
 * Một ca giao thất bại P7 trong khối của chi tiết đơn (docs 17 §4.15, §5.7): đầu ca (shipment, đợt, trạng thái, quá hạn) +
 * nút "Ghi quyết định" theo `allowedFailureCaseActions`; thông số; lịch sử quyết định (phí, đã rút) với nút "Rút quyết
 * định" trên dòng đang hiệu lực. Không ghi chú nội bộ nào ra khách — đây là màn nhân viên.
 */
export function FailureCaseItem({
  failure,
  currency,
  can,
}: {
  failure: DeliveryFailureCase;
  currency: string;
  can: (code: PermissionCode) => boolean;
}) {
  const actions = allowedFailureCaseActions(failure, can);
  const active = activeDecision(failure.decisions);
  return (
    <li className="space-y-2 py-3 first:pt-0 last:pb-0">
      <FailureCaseHeader
        failure={failure}
        actions={actions.includes("decide") ? <FailureDecisionAction failure={failure} /> : null}
      />
      <FailureCaseFacts failure={failure} />
      <FailureDecisionHistory
        decisions={failure.decisions}
        currency={currency}
        can={can}
        actionFor={(entry) =>
          actions.includes("withdraw") && entry.decisionId === active?.decisionId ? (
            <WithdrawDecisionAction target={{ failure, decisionId: entry.decisionId }} />
          ) : null
        }
      />
    </li>
  );
}
