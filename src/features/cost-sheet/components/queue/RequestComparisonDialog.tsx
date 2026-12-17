"use client";

import { COMPARISON_LABELS } from "@/constants/labels-cost-sheet";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { useCostComparison } from "../../queries";
import { ComparisonBlock } from "../detail/ComparisonBlock";
import { COST_REQUEST_COPY } from "../shared";

import type { CostRequest } from "../../types";

/** The request's "So với bản trước" (`GET /cost-requests/{id}/comparison`), read only. */
export function RequestComparisonDialog({
  request,
  onClose,
}: {
  request: CostRequest;
  onClose: () => void;
}) {
  const query = useCostComparison("request", request.id, true);
  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} className="sm:max-w-3xl">
      <FormDialogBody
        title={COMPARISON_LABELS.title}
        submitLabel="Đóng"
        canSubmit
        isPending={false}
        error={null}
        readOnly
        onSubmit={onClose}
        onCancel={onClose}
      >
        {query.isError ? (
          <LoadErrorState
            inline
            error={query.error}
            copy={COST_REQUEST_COPY}
            onRetry={() => void query.refetch()}
          />
        ) : query.isPending ? (
          <PageSkeleton variant="detail" />
        ) : (
          <ComparisonBlock comparison={query.data} />
        )}
      </FormDialogBody>
    </FormDialog>
  );
}
