"use client";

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
  const band = sheet.override;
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
