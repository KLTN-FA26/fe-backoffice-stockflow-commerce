"use client";

import { COST_SHEET_FORM_LABELS as F } from "@/constants/labels-cost-sheet";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { useSheetsOfSku } from "../../queries";
import { formForRequest } from "../../selectors";
import { EnterCostSheetDialog } from "../form/EnterCostSheetDialog";
import { COST_SHEET_COPY } from "../shared";

import type { CostRequest } from "../../types";

/**
 * "Nhập giá vốn" from a queue row. A saved sheet replaces the SKU's sheet in force whole, so the form starts from that
 * sheet's breaks and costs (read first) plus the counts asked — never from the asked counts alone, which would drop
 * the breaks already priced.
 */
export function EnterForRequestDialog({
  request,
  onClose,
}: {
  request: CostRequest;
  onClose: () => void;
}) {
  const sheets = useSheetsOfSku(request.sku, true);
  if (sheets.data) {
    const inForce = sheets.data.find((s) => s.status === "ACTIVE") ?? null;
    return (
      <EnterCostSheetDialog
        sku={request.sku}
        initial={formForRequest(request.sku, request.cartons, inForce)}
        stayOnSave
        onClose={onClose}
      />
    );
  }
  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()}>
      <FormDialogBody
        title={F.createTitle}
        submitLabel={F.save}
        canSubmit={false}
        isPending={false}
        error={null}
        readOnly
        onSubmit={onClose}
        onCancel={onClose}
      >
        {sheets.isError ? (
          <LoadErrorState
            inline
            error={sheets.error}
            copy={COST_SHEET_COPY}
            onRetry={() => void sheets.refetch()}
          />
        ) : (
          <PageSkeleton variant="detail" />
        )}
      </FormDialogBody>
    </FormDialog>
  );
}
