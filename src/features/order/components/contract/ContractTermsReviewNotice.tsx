"use client";

import { Pencil } from "lucide-react";

import { CONTRACT_ESIGN_LABELS, CONTRACT_ESIGN_PERMISSIONS } from "@/constants/contract-esign";
import { NEXT_IN_QUEUE_LABELS } from "@/constants/labels-next-in-queue";

import { NextInQueue } from "@/components/backoffice/NextInQueue";
import { NoticeStrip, NoticeStripActions } from "@/components/shared/NoticeStrip";
import { Button } from "@/components/ui/button";

import { useNextContract } from "../../sales-contract-next";
import { termsReviewOutcome } from "../../sales-contract-terms-review";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { SalesContract } from "../../sales-contract-schemas";

/**
 * What came of the terms review (14 BR-28): to Sales, why the draft is back in their hands, with the way to edit it; to the
 * manager who has just answered on this page (`decidedHere`), the result and the next contract waiting for them.
 */
export function ContractTermsReviewNotice({
  contract,
  can,
  decidedHere,
  onEdit,
}: {
  contract: SalesContract;
  can: (code: PermissionCode) => boolean;
  decidedHere: boolean;
  onEdit?: () => void;
}) {
  const next = useNextContract(
    "terms",
    contract.orderId,
    decidedHere && can(CONTRACT_ESIGN_PERMISSIONS.terms),
  );
  const outcome = termsReviewOutcome(contract);
  if (!outcome) return null;
  return (
    <NoticeStrip
      tone={outcome.approved ? "positive" : "danger"}
      action={
        <NoticeStripActions>
          {!outcome.approved && onEdit && (
            <Button type="button" size="sm" variant="outline" onClick={onEdit}>
              <Pencil className="size-3.5" aria-hidden="true" />{" "}
              {CONTRACT_ESIGN_LABELS.termsReview.edit}
            </Button>
          )}
          <NextInQueue next={next} emptyLabel={NEXT_IN_QUEUE_LABELS.termsEmpty} />
        </NoticeStripActions>
      }
    >
      {outcome.text}
      {outcome.note && (
        <span className="mt-1 block">
          <strong>{outcome.note.label}</strong>{" "}
          <span className="whitespace-pre-line">{outcome.note.text}</span>
        </span>
      )}
    </NoticeStrip>
  );
}
