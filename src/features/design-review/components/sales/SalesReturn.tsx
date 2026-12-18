"use client";

import { useState } from "react";

import { DESIGN_RETURN_LABELS } from "@/constants";

import { ApiError } from "@/lib/api/error";

import {
  designReviewErrorMessage,
  isDesignErrorCode,
  isUncertainOutcome,
} from "@/features/design-review/errors";
import { useReturnSalesDesign } from "@/features/design-review/sales-mutations";

import { toast } from "@/components/shared/Toast";

import { ReturnDialog } from "../detail/ReturnDialog";

import type { ReviewRoundDesign } from "@/features/design-review/types";
import type { ReturnBody } from "../detail/ReturnDialog";

/**
 * Sale trả lại một bản của lượt (FE-02 §B6): mở hộp "Trả lại" dùng chung, chốt `version` của bản lúc mở. Khách vừa rút /
 * đã được xử lý → đóng hộp, báo và để mutation tải lại lượt; lỗi khác hiện trong hộp, lỗi theo trường đặt về đúng ô.
 */
export function useSalesReturn(roundId: string) {
  const mutation = useReturnSalesDesign();
  const [entry, setEntry] = useState<ReviewRoundDesign | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Readonly<Record<string, string>>>();

  const open = (next: ReviewRoundDesign) => {
    setError(null);
    setFieldErrors(undefined);
    setEntry(next);
  };
  const submit = (body: ReturnBody) => {
    const design = entry?.design;
    if (!entry || !design) return;
    mutation.mutate(
      { roundId, designId: entry.designId, version: design.version, ...body },
      {
        onSuccess: () => setEntry(null),
        onError: (failure) => {
          if (isUncertainOutcome(failure)) return setEntry(null);
          if (isDesignErrorCode(failure, ["DESIGN_NOT_IN_SALES_REVIEW"])) {
            setEntry(null);
            toast.warning(DESIGN_RETURN_LABELS.notInSalesReview);
            return;
          }
          setError(designReviewErrorMessage(failure));
          if (failure instanceof ApiError) setFieldErrors(failure.fieldErrors);
        },
      },
    );
  };

  const dialog = (
    <ReturnDialog
      open={entry != null}
      onOpenChange={(next) => !next && setEntry(null)}
      title={DESIGN_RETURN_LABELS.salesTitle}
      hint={null}
      pending={mutation.isPending}
      error={error}
      fieldErrors={fieldErrors}
      sku={entry?.design?.sku}
      templateCode={entry?.design?.templateCode}
      onSubmit={submit}
      onCancel={() => setEntry(null)}
    />
  );
  return { open, dialog, pending: mutation.isPending };
}
