"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ADMIN_ROUTES, QUOTE_PERMISSIONS } from "@/constants";
import { QUOTE_MERGE_LABELS as L } from "@/constants/labels-quote-amendment";

import { useCan } from "@/lib/auth";
import { formatDate } from "@/lib/format/date";
import { formatDesiredDelivery } from "@/lib/format/delivery-window";

import { quoteErrorMessage } from "@/features/quote/errors";
import { useAbsorbMergeAsk } from "@/features/quote/mutations";
import { useMergeRequestApproval } from "@/features/quote/request-approval";
import {
  MERGE_ASKS_ANCHOR,
  mergeAbsorbBlocker,
  mergeAskBlock,
} from "@/features/quote/supplement-selectors";

import { NoticeStrip, NoticeStripActions } from "@/components/shared/NoticeStrip";
import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

import { MergeDeclineDialog } from "./MergeDeclineDialog";

import type { PendingMergeAsk } from "@/features/quote/quote-amendment-schemas";
import type { Quote } from "@/features/quote/types";

/** "Thiết kế A (3 thùng), Thiết kế B (2 thùng)" — tên thiết kế, không có thì SKU. */
function askSummary(ask: PendingMergeAsk) {
  const total = ask.lines.reduce((sum, line) => sum + line.cartons, 0);
  const designs = ask.lines
    .map((line) => L.line(line.designName ?? line.customerSku ?? "—", line.cartons))
    .join(", ");
  return L.ask(designs, total);
}

function AskDetails({ ask }: { ask: PendingMergeAsk }) {
  const merging = ask.lines.filter((line) => line.onExisting);
  const facts = [
    ask.deliveryAddressLabel,
    ask.desiredDeliveryDates.length > 1
      ? formatDesiredDelivery(ask.desiredDeliveryDates)
      : ask.desiredDeliveryDate
        ? L.desiredDate(formatDate(ask.desiredDeliveryDate))
        : null,
    ...merging.map(
      (line) =>
        `${line.designName ?? line.customerSku ?? "—"}: ${L.onExisting[line.onExisting ?? "ADD"](line.cartonsOnQuoteNow)}`,
    ),
  ].filter(Boolean);
  if (facts.length === 0) return null;
  return <span className="text-ink-secondary mt-0.5 block text-xs">{facts.join(" · ")}</span>;
}

/**
 * Yêu cầu gộp của khách đang chờ trên báo giá (flow audit 2026-12-03 §4.4, §4.5) — một dải cho mỗi yêu cầu, ở trang chi
 * tiết và đầu form sửa. "Thêm vào báo giá" gửi phiên bản đang xem (BE 409 `QUOTE_MERGE_TARGET_CHANGED` nếu đã cũ → tải
 * lại). Gộp vào báo giá đã thành đơn thì BE trả báo giá bổ sung → mở báo giá đó. Nút cần `sales-quotes:UPDATE`.
 */
export function MergeAskNotices({ quote }: { quote: Quote }) {
  const router = useRouter();
  const canUpdate = useCan(QUOTE_PERMISSIONS.update);
  const absorb = useAbsorbMergeAsk();
  const [declining, setDeclining] = useState<{ quoteId: string; requestId: string } | null>(null);
  const asks = [
    ...quote.pendingMergeAsks.map((ask) => ({
      ...ask,
      baseQuoteId: quote.id,
      baseQuoteNumber: quote.quoteNumber,
      baseQuoteVersion: quote.version,
    })),
    ...quote.baseQuotePendingMergeAsks,
  ];
  const approvalBlocker = useMergeRequestApproval(quote.customerId, canUpdate && asks.length > 0);
  if (asks.length === 0) return null;
  // Round 2 BO (c): only a quote BE takes the ask into offers "Thêm vào báo giá"; otherwise say what to do first.
  const absorbBlocked = mergeAbsorbBlocker(quote.status);
  const answerFirst = mergeAskBlock(quote) !== null;
  const onError = (error: unknown) => toast.error(quoteErrorMessage(error));
  return (
    <section
      id={MERGE_ASKS_ANCHOR}
      aria-label={L.title(asks.length)}
      className="scroll-mt-20 space-y-2"
    >
      {asks.map((ask) => {
        const blocker = absorbBlocked ?? approvalBlocker(ask.requestId);
        return (
          <NoticeStrip
            key={ask.requestId}
            tone={answerFirst ? "warning" : "info"}
            action={
              canUpdate && (
                <NoticeStripActions>
                  <Button
                    type="button"
                    size="sm"
                    disabled={absorb.isPending || !!blocker}
                    title={blocker ?? undefined}
                    aria-describedby={blocker ? `merge-absorb-blocked-${ask.requestId}` : undefined}
                    onClick={() =>
                      absorb.mutate(
                        {
                          quoteId: ask.baseQuoteId,
                          requestId: ask.requestId,
                          version: ask.baseQuoteVersion,
                        },
                        {
                          onSuccess: (saved) => {
                            if (saved.id !== quote.id)
                              router.push(ADMIN_ROUTES.quotes.detail(saved.id));
                          },
                          onError,
                        },
                      )
                    }
                  >
                    {L.absorb}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setDeclining({ quoteId: ask.baseQuoteId, requestId: ask.requestId })
                    }
                  >
                    {L.decline}
                  </Button>
                </NoticeStripActions>
              )
            }
          >
            <strong className="font-semibold">{askSummary(ask)}</strong>
            <AskDetails ask={ask} />
            {answerFirst && (
              <span className="text-ink-secondary mt-0.5 block text-xs">{L.answerFirst}</span>
            )}
            {canUpdate && blocker && (
              <span
                id={`merge-absorb-blocked-${ask.requestId}`}
                className="text-ink-secondary mt-0.5 block text-xs"
              >
                {blocker}
              </span>
            )}
          </NoticeStrip>
        );
      })}
      <MergeDeclineDialog
        quoteId={declining?.quoteId ?? quote.id}
        requestId={declining?.requestId ?? null}
        onClose={() => setDeclining(null)}
        onError={onError}
      />
    </section>
  );
}
