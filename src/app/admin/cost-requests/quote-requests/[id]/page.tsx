import { NAV_ITEM_LABELS, NAV_PLACEHOLDER_LABELS } from "@/constants/labels-nav";

import { EmptyState } from "@/components/shared/EmptyState";

/** Placeholder (P0): package P3 (costing one quote request, C5) replaces this page. */
export default function QuoteRequestCostEntryPage() {
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{NAV_ITEM_LABELS.costRequests}</h1>
      <EmptyState title={NAV_PLACEHOLDER_LABELS.empty} />
    </div>
  );
}
