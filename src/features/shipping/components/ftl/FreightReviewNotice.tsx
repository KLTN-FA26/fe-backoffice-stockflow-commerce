"use client";

import { Send, Undo2 } from "lucide-react";
import { useState } from "react";

import { FREIGHT_BOOKING_LABELS as FB, FREIGHT_ERROR_MESSAGES } from "@/constants/labels-freight";

import { apiErrorMessage } from "@/lib/api/error-message";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatRatePercent } from "@/lib/format/number";

import { useWithdrawFreightOverrun } from "@/features/shipping/freight-mutations";
import { coveringApproval } from "@/features/shipping/freight-selectors";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import type { FreightPanelState } from "@/features/shipping/freight-selectors";
import type { FreightBudget } from "@/features/shipping/types";

/**
 * Việc tiếp theo theo khối ngân sách chuyến (VC-12): dưới ngưỡng → đặt luôn; đã có lần duyệt cho phép (cùng hãng, cùng
 * ngân sách, giá không cao hơn — §1.10) → đặt được; đang chờ → rút được; vượt mà chưa xin → "Gửi duyệt vượt ngân sách",
 * kèm lý do của lần bị từ chối gần nhất. Người dùng ở đây đã có `fulfillment-dispatch:UPDATE` (mở được hộp đặt xe) —
 * Backend phải re-check (F5, F8).
 */
export function FreightReviewNotice({
  state,
  budget,
  price,
  overrun,
  carrierId,
  carrierName,
  onRequest,
}: {
  state: Exclude<FreightPanelState, "skipped">;
  budget: FreightBudget;
  price: number | null;
  overrun: number | null;
  carrierId: string;
  carrierName: string | null;
  onRequest: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const withdraw = useWithdrawFreightOverrun();
  const pending = budget.pendingReview;

  if (state === "noPrice") return <p className="text-ink-tertiary text-xs">{FB.noPriceYet}</p>;
  if (state === "within") return <Notice tone="positive">{FB.withinBudget}</Notice>;
  if (state === "covered") {
    const approval = coveringApproval(budget, { carrierId, price: price ?? 0 });
    return (
      <Notice tone="positive">
        {FB.approvalUsable(
          formatMoney(approval?.priceExclVat ?? price ?? 0, "VND"),
          approval?.carrierName ?? carrierName ?? FB.carrier,
        )}
      </Notice>
    );
  }
  const over = FB.overThreshold(
    overrun == null ? "—" : formatRatePercent(overrun),
    formatRatePercent(budget.thresholdPercent),
  );
  if (state === "pending" && pending)
    return (
      <Notice tone="info">
        <p>{over}</p>
        <p className="mt-1">{FB.pending(formatDateTime(pending.requestedAt))}</p>
        <Button
          type="button"
          size="xs"
          variant="outline"
          className="mt-2"
          onClick={() => setConfirming(true)}
        >
          <Undo2 className="size-3.5" aria-hidden /> {FB.withdrawAction}
        </Button>
        <ConfirmDialog
          open={confirming}
          onOpenChange={(next) => !next && !withdraw.isPending && setConfirming(false)}
          title={FB.withdrawTitle}
          description={FB.withdrawDescription}
          confirmLabel={FB.withdrawAction}
          variant="default"
          loading={withdraw.isPending}
          closeOnConfirm={false}
          error={error ?? undefined}
          onConfirm={() =>
            withdraw.mutate(
              { reviewId: pending.id, version: pending.version },
              {
                onSuccess: () => setConfirming(false),
                onError: (e) => setError(apiErrorMessage(e, FREIGHT_ERROR_MESSAGES)),
              },
            )
          }
        />
      </Notice>
    );
  return (
    <Notice tone="warning">
      <p>{over}</p>
      {budget.lastRejected?.decisionNote && (
        <p className="mt-1">{FB.lastRejected(budget.lastRejected.decisionNote)}</p>
      )}
      <Button type="button" size="xs" variant="outline" className="mt-2" onClick={onRequest}>
        <Send className="size-3.5" aria-hidden /> {FB.requestAction}
      </Button>
    </Notice>
  );
}
