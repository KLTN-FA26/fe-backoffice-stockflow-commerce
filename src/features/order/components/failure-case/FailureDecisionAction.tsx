"use client";

import { Gavel } from "lucide-react";

import { FAILURE_CASE_LABELS } from "@/constants";

import { FormDialog } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";

import { useDecideFailureCase } from "../../delivery-failure-mutations";
import { usePendingSafeDialog } from "../usePendingSafeDialog";

import { FailureDecisionForm } from "./FailureDecisionForm";

import type { DeliveryFailureCase } from "../../delivery-failure-schemas";

/**
 * Nút "Ghi quyết định" trên một ca P7 → hộp thoại (docs 17 §4.15 bước 64). Hiện khi `allowedFailureCaseActions` có
 * "decide" (quyền + còn quyết định ghi được). UI-only — Backend phải re-check.
 */
export function FailureDecisionAction({ failure }: { failure: DeliveryFailureCase }) {
  const mutation = useDecideFailureCase();
  const dialog = usePendingSafeDialog(mutation.isPending);
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={dialog.show}>
        <Gavel className="size-3.5" aria-hidden="true" /> {FAILURE_CASE_LABELS.dialog.open}
      </Button>
      <FormDialog
        open={dialog.open}
        onOpenChange={dialog.onOpenChange}
        className="sm:max-w-[640px]"
      >
        <FailureDecisionForm failure={failure} mutation={mutation} onClose={dialog.close} />
      </FormDialog>
    </>
  );
}
