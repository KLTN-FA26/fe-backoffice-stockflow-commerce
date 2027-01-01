"use client";

import { SALES_CONTRACT_STATUS_LABELS, SALES_CONTRACT_STATUS_TONE_KEY } from "@/constants";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { StatusDot } from "@/components/shared/StatusDot";

import { useContractRevisions } from "../../sales-contract-esign-queries";
import { useSalesContractHistory } from "../../sales-contract-queries";

import { ContractEsignBadges } from "./ContractEsignBadges";
import { ContractRevisions } from "./ContractRevisions";
import { HistoryGroup, HistoryRow } from "./HistoryList";

import type { SalesContract } from "../../sales-contract-schemas";

const H = ORDER_CONTRACT_LABELS.history;
const MONO = "font-[family-name:var(--font-mono)] tabular-nums";

/** Nhóm "Các bản hợp đồng" (`GET …/contract/history`) — mọi bản, kể cả bản đã huỷ; tổng có thuế căn phải. */
function ContractVersions({ history }: { history: ReturnType<typeof useSalesContractHistory> }) {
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
 * Mục "Lịch sử hợp đồng" ở cuối tab (GIAO-DIEN §3.2): một panel gộp phiên bản đã gửi (khi hợp đồng còn hiệu lực) và các
 * bản hợp đồng của đơn — cùng khuôn dòng, nút tải / số tiền căn phải. A group is drawn once it has something the page does
 * not already show: a version sent, a contract other than the one in force (owner 30/12/2026: no empty frames).
 * Both queries live here and are handed down: a group that asked again on mounting would, after a failed load, clear the
 * error that shows it, be taken away, and ask for ever.
 */
export function ContractHistorySection({
  orderId,
  live,
}: {
  orderId: string;
  /** The contract in force, shown above; null = none. */
  live: Pick<SalesContract, "id"> | null;
}) {
  const history = useSalesContractHistory(orderId, true);
  const revisions = useContractRevisions(orderId, !!live);
  const others = history.isError || (history.data ?? []).some((version) => version.id !== live?.id);
  const sent = !!live && (revisions.isError || (revisions.data ?? []).length > 0);
  if (!others && !sent) return null;
  return (
    <DetailPanel title={H.title} flush>
      {sent && <ContractRevisions orderId={orderId} query={revisions} />}
      {others && <ContractVersions history={history} />}
    </DetailPanel>
  );
}
