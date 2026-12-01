"use client";

import { Truck } from "lucide-react";

import { REDELIVERY_LABELS } from "@/constants";

import { FormDialog } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";

import { useDecideRedelivery } from "../../delivery-failure-mutations";
import { usePendingSafeDialog } from "../usePendingSafeDialog";

import { RedeliveryDecisionForm } from "./RedeliveryDecisionForm";

import type { RedeliveryMode } from "../../redelivery-schemas";
import type { RedeliveryCase } from "./useRedeliveryForm";

/**
 * Nút "Giao lại riêng" / "Giao kèm đợt {n}" trên một ca (§2.B) → hộp thoại quyết định (§2.C). Quyền
 * `sales-order-holds:UPDATE` do `allowedDeliveryFailureActions` gate. UI-only — Backend phải re-check.
 */
export function RedeliveryDecisionAction({
  failure,
  mode,
  allowNextBatch,
  previousFee,
}: {
  failure: RedeliveryCase;
  mode: RedeliveryMode;
  allowNextBatch: boolean;
  previousFee: string | null;
}) {
  const mutation = useDecideRedelivery();
  const dialog = usePendingSafeDialog(mutation.isPending);
  const A = REDELIVERY_LABELS.actions;
  const label =
    mode === "WITH_NEXT_BATCH" && failure.nextBatch
      ? A.WITH_NEXT_BATCH(failure.nextBatch.seq)
      : A.OWN_TRIP;
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={dialog.show}>
        <Truck className="size-3.5" aria-hidden="true" /> {label}
      </Button>
      <FormDialog
        open={dialog.open}
        onOpenChange={dialog.onOpenChange}
        className="sm:max-w-[640px]"
      >
        <RedeliveryDecisionForm
          failure={failure}
          initialMode={mode}
          allowNextBatch={allowNextBatch}
          previousFee={previousFee}
          mutation={mutation}
          onClose={dialog.close}
        />
      </FormDialog>
    </>
  );
}
