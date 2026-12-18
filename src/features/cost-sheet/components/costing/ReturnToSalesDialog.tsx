"use client";

import { COSTING_LABELS, COSTING_LIMITS } from "@/constants/labels-cost-pricing";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import { costErrorMessage } from "../../errors";
import { useReturnCosting } from "../../mutations";

import type { CostingFacts } from "../../types";

const E = COSTING_LABELS.entry;

/**
 * "Trả lại Sale" from the costing step (`POST …/cost-return`, HOP-DONG-API §2.8): a reason (1–500) is required; the
 * request goes RETURNED and Sales revise or cancel it. A stale version reloads the screen.
 */
export function ReturnToSalesDialog({
  facts,
  onClose,
}: {
  facts: CostingFacts;
  onClose: () => void;
}) {
  const giveBack = useReturnCosting();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !giveBack.isPending && onClose()}
      title={E.returnTitle}
      description={E.returnDescription}
      confirmLabel={E.returnToSales}
      requireReason
      reasonLabel={E.returnReason}
      reasonMaxLength={COSTING_LIMITS.reasonMax}
      closeOnConfirm={false}
      loading={giveBack.isPending}
      variant="danger"
      error={giveBack.error ? costErrorMessage(giveBack.error) : undefined}
      onConfirm={(reason) =>
        giveBack.mutate(
          { id: facts.pricingRequestId, version: facts.version, reason: (reason ?? "").trim() },
          { onSuccess: onClose },
        )
      }
    />
  );
}
