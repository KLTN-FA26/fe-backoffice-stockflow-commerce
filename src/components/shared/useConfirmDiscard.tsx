"use client";

import { useState } from "react";

import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";

import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes";

import { ConfirmDialog } from "./ConfirmDialog";

export function useConfirmDiscard(dirty: boolean, pending: boolean, close: () => void) {
  const [confirming, setConfirming] = useState(false);
  useUnsavedChangesWarning(dirty);
  return {
    requestClose: () => {
      if (!pending) {
        if (dirty) setConfirming(true);
        else close();
      }
    },
    discardDialog: (
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={L.discardTitle}
        description={L.discardDescription}
        confirmLabel={L.discard}
        onConfirm={close}
      />
    ),
  };
}
