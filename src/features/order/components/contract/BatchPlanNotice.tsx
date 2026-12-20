"use client";

import { Rows3 } from "lucide-react";

import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import type { BatchPlanMismatch } from "../../sales-contract-batch-plan";

const L = ORDER_CONTRACT_LABELS.batchPlan;

/** Chốt 21/12: against the pricing request the schedule was filled from, else the quote's plan. */
const mismatchText = (mismatch: BatchPlanMismatch) =>
  mismatch.fromRequest
    ? L.requestMismatch(mismatch.planned)
    : L.mismatch(mismatch.planned, mismatch.scheduled);

/**
 * "Báo giá dự kiến N đợt, hợp đồng có M đợt" (HOP-DONG-API-2 E-BO5, QUYET-DINH C1), or "Khác yêu cầu: N đợt" for an
 * order from a pricing request (chốt 21/12): a warning, never a block. In the editor it offers "Tạo N dòng đợt giao"
 * (`onPrefill`) - not for a request's order, whose schedule was already filled from the request.
 */
export function BatchPlanNotice({
  mismatch,
  onPrefill,
}: {
  mismatch: BatchPlanMismatch;
  onPrefill?: () => void;
}) {
  return (
    // GIAO-DIEN §5: một câu kèm nút "Tạo N đợt" (trong editor), không ba câu hướng dẫn.
    <Notice tone="warning">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{mismatchText(mismatch)}</span>
        {onPrefill && !mismatch.fromRequest && (
          <Button type="button" variant="outline" size="sm" onClick={onPrefill}>
            <Rows3 className="size-3.5" aria-hidden="true" /> {L.prefill(mismatch.planned)}
          </Button>
        )}
      </div>
    </Notice>
  );
}

/** The same mismatch inside the send confirmation (E-BO5): Sales confirm knowingly; the send goes ahead either way. */
export function BatchPlanSendNotice({ mismatch }: { mismatch: BatchPlanMismatch }) {
  return (
    <Notice tone="warning">
      <span className="font-medium">{mismatchText(mismatch)}</span>
    </Notice>
  );
}
