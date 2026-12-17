"use client";

import { useState } from "react";
import { CopyPlus } from "lucide-react";
import { useRouter } from "next/navigation";

import { ADMIN_ROUTES, COST_REQUEST_PERMISSIONS, QUOTE_PERMISSIONS } from "@/constants";
import { REQUOTE_LABELS as L } from "@/constants/labels-requote";

import { localizedServerErrorMessage } from "@/lib/api/error-message";
import { useCan } from "@/lib/auth/components/Can";
import { requoteRefusalOf, useRequoteAction } from "@/lib/references/requote";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { ActionTrigger } from "@/components/shared/ObjectActions";
import { toast } from "@/components/shared/Toast";

import { belowFloorText, costRequestsText, refusalText } from "./requote-feedback";

import type { RequoteOutcome, RequoteSource } from "@/lib/references/requote";

/**
 * "Báo giá lại" (B3.1, BR-Q23; BE `POST /quotes/requotes`, `sales-quotes:CREATE`) on an accepted / converted quote and
 * on an order not cancelled: draws the source up again as a new draft of the same customer, every line at the same
 * cartons, priced at what was agreed last time. The screen mounts it only where the BE accepts the source's status; the
 * refusals it cannot see (another salesperson's customer, a SKU no longer sold) come back as 409 REQUOTE_SOURCE_INVALID
 * and are shown in the dialog with the BE's reason. Then: the new draft opens, and toasts list the SKUs waiting for a cost
 * and the lines now below the floor. UI-only gating: Backend phải re-check (`RequoteService.requote`).
 */
export function RequoteAction({
  source,
  sourceNumber,
  customerId,
  errorMessage = localizedServerErrorMessage,
}: {
  source: RequoteSource;
  /** Number of the quote / order shown in the dialog title. */
  sourceNumber: string;
  customerId?: string | null;
  errorMessage?: (error: unknown) => string;
}) {
  const router = useRouter();
  const canCreate = useCan(QUOTE_PERMISSIONS.create);
  const canReadCostRequests = useCan(COST_REQUEST_PERMISSIONS.read);
  const action = useRequoteAction();
  const [open, setOpen] = useState(false);
  if (!canCreate) return null;

  const announce = (outcome: RequoteOutcome) => {
    const { quote, openedCostRequests, belowFloorLines, replayed } = outcome;
    toast.success(replayed ? L.replayed(quote.quoteNumber) : L.done(quote.quoteNumber));
    if (openedCostRequests.length > 0)
      toast.warning(
        L.costRequests.title(openedCostRequests.length),
        costRequestsText(openedCostRequests),
        canReadCostRequests
          ? { action: { label: L.costRequests.open, href: ADMIN_ROUTES.costRequests.list } }
          : undefined,
      );
    if (belowFloorLines.length > 0)
      toast.warning(L.belowFloor.title(belowFloorLines.length), belowFloorText(belowFloorLines));
  };

  const refusal = action.isError ? requoteRefusalOf(action.error) : null;
  const error = action.isError
    ? refusal
      ? refusalText(refusal)
      : errorMessage(action.error)
    : null;

  return (
    <>
      <ActionTrigger
        icon={CopyPlus}
        label={L.action}
        onClick={() => {
          action.reset();
          setOpen(true);
        }}
      />
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => !action.isPending && setOpen(next)}
        title={L.dialog.title(sourceNumber)}
        description={L.dialog.description}
        confirmLabel={L.dialog.confirm}
        variant="default"
        loading={action.isPending}
        closeOnConfirm={false}
        error={error}
        onConfirm={() =>
          action.run(source, customerId, (outcome) => {
            setOpen(false);
            announce(outcome);
            router.push(ADMIN_ROUTES.quotes.detail(outcome.quote.id));
          })
        }
      />
    </>
  );
}
