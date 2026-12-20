"use client";

import { PRINT_MATRIX_LABELS as M, PRINT_METHOD_LABELS as L } from "@/constants";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import type { PrintImpact } from "@/features/print-method/types";

/**
 * Hỏi xác nhận trước khi lưu, kèm tác động BE tính (FE-02 §B1 `/impact`): mẫu mất / đổi luật / thêm cách in, bản chờ
 * duyệt có thể phải xuất lại (cận trên; null → "không rõ", không hiện 0). Tính không được → vẫn cho lưu.
 */
export function ImpactDialog({
  open,
  impact,
  loading,
  failed,
  saving,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  impact: PrintImpact | undefined;
  loading: boolean;
  failed: boolean;
  saving: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const lines = impact
    ? [
        impact.templatesLosing > 0
          ? M.impactLosing(impact.templatesLosing, impact.variantsLosing)
          : null,
        impact.templatesChanging > 0
          ? M.impactChanging(impact.templatesChanging, impact.variantsChanging)
          : null,
        impact.templatesGaining > 0
          ? M.impactGaining(impact.templatesGaining, impact.variantsGaining)
          : null,
      ].filter((line): line is string => line != null)
    : [];
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => !next && !saving && onCancel()}
      title={M.impactTitle}
      description={M.impactDescription}
      confirmLabel={M.confirmSave}
      variant={impact && impact.templatesLosing > 0 ? "danger" : "default"}
      loading={saving}
      closeOnConfirm={false}
      confirmDisabled={loading}
      onConfirm={onConfirm}
    >
      {loading && <p className="text-ink-secondary text-[0.8125rem]">{M.impactLoading}</p>}
      {failed && <p className="text-ink-secondary text-[0.8125rem]">{M.impactFailed}</p>}
      {impact && (
        <ul className="text-ink-primary list-disc space-y-1 pl-5 text-[0.8125rem]">
          {lines.length === 0 ? (
            <li>{M.impactNone}</li>
          ) : (
            lines.map((line) => <li key={line}>{line}</li>)
          )}
          <li>
            {M.impactPending(
              impact.pendingReviews == null ? L.unknown : String(impact.pendingReviews),
            )}
          </li>
        </ul>
      )}
    </ConfirmDialog>
  );
}
