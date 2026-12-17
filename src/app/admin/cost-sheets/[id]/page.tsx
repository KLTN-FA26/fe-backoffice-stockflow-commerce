import { NAV_ITEM_LABELS, NAV_PLACEHOLDER_LABELS } from "@/constants/labels-nav";

import { EmptyState } from "@/components/shared/EmptyState";

/** Placeholder (P0): package P3 (cost sheet detail, C2) replaces this page. */
export default function CostSheetDetailPage() {
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{NAV_ITEM_LABELS.costSheets}</h1>
      <EmptyState title={NAV_PLACEHOLDER_LABELS.empty} />
    </div>
  );
}
