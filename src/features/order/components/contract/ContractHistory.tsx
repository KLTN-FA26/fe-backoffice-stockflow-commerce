"use client";

import { SALES_CONTRACT_STATUS_LABELS, SALES_CONTRACT_STATUS_TONE_KEY } from "@/constants";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { StatusDot } from "@/components/shared/StatusDot";

import { useSalesContractHistory } from "../../sales-contract-queries";

import { ContractEsignBadges } from "./ContractEsignBadges";
import { ContractRevisions } from "./ContractRevisions";
import { HistoryGroup, HistoryRow } from "./HistoryList";

const H = ORDER_CONTRACT_LABELS.history;
const MONO = "font-[family-name:var(--font-mono)] tabular-nums";

/** Nhóm "Các bản hợp đồng" (`GET …/contract/history`) — mọi bản, kể cả bản đã huỷ; tổng có thuế căn phải. */
export function ContractHistory({ orderId }: { orderId: string }) {
  const history = useSalesContractHistory(orderId, true);
  return (
    <HistoryGroup title={H.versions}>
      {history.isPending ? (
        <p className="text-ink-tertiary px-4 py-2.5 text-[0.8125rem]">{H.loading}</p>
      ) : history.isError ? (
        <p className="text-danger px-4 py-2.5 text-[0.8125rem]">
          {H.versionsError}{" "}
          <button type="button" className="underline" onClick={() => void history.refetch()}>
            {H.retry}
          </button>
        </p>
      ) : history.data.length === 0 ? (
        <p className="text-ink-tertiary px-4 py-2.5 text-[0.8125rem]">{H.noVersions}</p>
      ) : (
        <ul className="divide-y divide-(--table-line)">
          {history.data.map((version) => (
            <HistoryRow
              key={version.id}
              title={
                <>
                  <span className={MONO}>{version.contractNumber}</span>
                  <StatusDot
                    domain="order"
                    status={SALES_CONTRACT_STATUS_TONE_KEY[version.status]}
                    label={SALES_CONTRACT_STATUS_LABELS[version.status]}
                  />
                  <ContractEsignBadges contract={version} />
                </>
              }
              meta={[version.sentAt && `${H.sent} ${formatDateTime(version.sentAt)}`]}
              note={version.cancellationReason && `${H.cancelled}: ${version.cancellationReason}`}
              aside={
                <span className={`text-ink-primary text-sm ${MONO}`}>
                  {formatMoney(version.totals.totalAmount, version.totals.currency)}
                </span>
              }
            />
          ))}
        </ul>
      )}
    </HistoryGroup>
  );
}

/**
 * Mục "Lịch sử hợp đồng" ở cuối tab (GIAO-DIEN §3.2, luôn hiện, không bật / tắt): một panel gộp phiên bản đã gửi (khi hợp
 * đồng còn hiệu lực) và các bản hợp đồng của đơn — cùng khuôn dòng, nút tải / số tiền căn phải.
 */
export function ContractHistorySection({
  orderId,
  withRevisions,
}: {
  orderId: string;
  withRevisions: boolean;
}) {
  return (
    <DetailPanel title={H.title} flush>
      {withRevisions && <ContractRevisions orderId={orderId} />}
      <ContractHistory orderId={orderId} />
    </DetailPanel>
  );
}
