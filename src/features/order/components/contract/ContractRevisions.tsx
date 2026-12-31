"use client";

import { useState } from "react";
import { Download } from "lucide-react";

import { CONTRACT_ESIGN_LABELS as L } from "@/constants/contract-esign";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { CONTRACT_AMENDMENT_LABELS as A } from "@/constants/labels-quote-amendment";
import { openLink } from "@/lib/files/open-blob";
import { formatDateTime } from "@/lib/format/date";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { supplementOfRevision } from "../../revision-cause";
import { getContractEsignLink } from "../../sales-contract-esign-api";
import { contractEsignError } from "../../sales-contract-esign-queries";

import { HistoryGroup, HistoryRow } from "./HistoryList";

import type { useContractRevisions } from "../../sales-contract-esign-queries";

const H = ORDER_CONTRACT_LABELS.history;

/**
 * Nhóm "Phiên bản đã gửi" trong mục Lịch sử hợp đồng: mỗi lần gửi một dòng (phiên bản, người gửi, lúc gửi, lý do sửa) và
 * nút "Tải" căn phải. BE chưa có ký số (`null`) → không hiện nhóm.
 */
export function ContractRevisions({
  orderId,
  query,
}: {
  orderId: string;
  /** Asked for by the section that decides whether to draw this group (`ContractHistorySection`). */
  query: ReturnType<typeof useContractRevisions>;
}) {
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState<number[]>([]);
  if (query.data === null) return null;
  const download = async (number: number) => {
    setBusy(number);
    setError(null);
    try {
      const link = await getContractEsignLink(orderId, `/revisions/${number}/document`);
      if (link) openLink(link.url);
      else {
        setUnavailable((items) => [...items, number]);
        setError(L.unavailable);
      }
    } catch (failure: unknown) {
      setError(contractEsignError(failure));
    } finally {
      setBusy(null);
    }
  };
  return (
    <HistoryGroup title={H.revisions}>
      {query.isPending ? (
        <div className="px-4 py-2.5">
          <Skeleton className="h-10 w-full" />
        </div>
      ) : query.isError ? (
        <div className="px-4 py-2.5">
          <Notice tone="warning">
            {H.revisionsError}{" "}
            <Button size="sm" variant="link" onClick={() => void query.refetch()}>
              {H.retry}
            </Button>
          </Notice>
        </div>
      ) : (
        <>
          {error && (
            <div className="px-4 pt-2.5">
              <Notice tone="warning">{error}</Notice>
            </div>
          )}
          {!query.data.length ? (
            <p className="text-ink-tertiary px-4 py-2.5 text-[0.8125rem]">{H.noRevisions}</p>
          ) : (
            <ul className="divide-y divide-(--table-line)">
              {query.data.map((revision, index) => {
                const number = revision.revision;
                const supplement = supplementOfRevision(revision);
                const cause =
                  supplement !== null
                    ? `${A.revisionCause}: ${A.revisionBy(supplement || "—")}`
                    : revision.changeRequestReason
                      ? `${H.changeRequest}: ${revision.changeRequestReason}`
                      : null;
                return (
                  <HistoryRow
                    key={number ?? index}
                    title={H.revision(number ?? "—")}
                    meta={[revision.sentByName, revision.sentAt && formatDateTime(revision.sentAt)]}
                    note={
                      cause && (
                        <>
                          {cause}
                          {revision.changeRequestedAt &&
                            ` · ${formatDateTime(revision.changeRequestedAt)}`}
                        </>
                      )
                    }
                    aside={
                      revision.documentAvailable &&
                      number != null &&
                      !unavailable.includes(number) && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy !== null}
                          aria-label={`${H.download} ${H.revision(number).toLowerCase()}`}
                          onClick={() => void download(number)}
                        >
                          <Download className="size-3.5" aria-hidden />
                          {busy === number ? H.downloading : H.download}
                        </Button>
                      )
                    }
                  />
                );
              })}
            </ul>
          )}
        </>
      )}
    </HistoryGroup>
  );
}
