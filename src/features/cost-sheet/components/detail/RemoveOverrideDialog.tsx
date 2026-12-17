"use client";

import { useState } from "react";

import { COST_SHEET_LIMITS, MARGIN_OVERRIDE_LABELS as M } from "@/constants/labels-cost-sheet";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import { costErrorMessage } from "../../errors";
import { useDeleteMarginOverride } from "../../mutations";
import { SupersededLink } from "./OverrideFields";

import type { CostSheet } from "../../types";

/** "Bỏ khung riêng" (`DELETE …/margin-override?version&note`): the breaks fall back to the type's or default band. */
export function RemoveOverrideDialog({
  sheet,
  onClose,
}: {
  sheet: CostSheet;
  onClose: () => void;
}) {
  const remove = useDeleteMarginOverride();
  // The band as the dialog opened on it: a refusal that reloads the sheet (its band removed meanwhile,
  // COST_SHEET_NOT_FOUND) keeps the dialog open to say so instead of vanishing with the band.
  const [band] = useState(sheet.override);
  if (!band) return null;

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !remove.isPending && onClose()}
      title={M.removeTitle}
      description={M.removeDescription}
      confirmLabel={M.removeConfirm}
      variant="danger"
      requireReason
      reasonLabel={M.reason}
      reasonMaxLength={COST_SHEET_LIMITS.textMax}
      closeOnConfirm={false}
      loading={remove.isPending}
      error={
        remove.error ? (
          <span className="space-y-1">
            <span className="block">{costErrorMessage(remove.error)}</span>
            <SupersededLink error={remove.error} sheetId={sheet.id} onNavigate={onClose} />
          </span>
        ) : undefined
      }
      onConfirm={(reason) =>
        remove.mutate(
          { id: sheet.id, version: band.version, note: (reason ?? "").trim() },
          { onSuccess: onClose },
        )
      }
    />
  );
}
