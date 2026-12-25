"use client";

import { ADMIN_ROUTES } from "@/constants";
import Link from "next/link";

import { COST_SHEET_DETAIL_LABELS as D } from "@/constants/labels-cost-sheet";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import { activeSheetIdOf, costErrorMessage } from "../../errors";
import { useExtendCostSheet } from "../../mutations";

import type { CostSheet } from "../../types";

/**
 * "Gia hạn": same costs, a new sheet from today for the policy's days (`POST …/extension`). A sheet replaced meanwhile
 * answers 409 COST_SHEET_SUPERSEDED with the sheet in force, offered as a link; the lists reload either way.
 */
export function ExtendSheetDialog({
  sheet,
  onClose,
  onExtended,
}: {
  sheet: CostSheet;
  onClose: () => void;
  onExtended: (next: CostSheet) => void;
}) {
  const extend = useExtendCostSheet();
  const activeId = activeSheetIdOf(extend.error);

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !extend.isPending && onClose()}
      title={D.extendTitle}
      description={D.extendDescription}
      confirmLabel={D.actions.extend}
      variant="default"
      closeOnConfirm={false}
      loading={extend.isPending}
      error={
        extend.error ? (
          <span>
            {costErrorMessage(extend.error)}{" "}
            {activeId && activeId !== sheet.id && (
              <Link
                href={ADMIN_ROUTES.costSheets.detail(activeId)}
                className="text-accent-text font-medium hover:underline"
                onClick={onClose}
              >
                {D.openActive}
              </Link>
            )}
          </span>
        ) : undefined
      }
      onConfirm={() =>
        extend.mutate(
          { id: sheet.id, version: sheet.version },
          { onSuccess: (next) => onExtended(next) },
        )
      }
    />
  );
}
