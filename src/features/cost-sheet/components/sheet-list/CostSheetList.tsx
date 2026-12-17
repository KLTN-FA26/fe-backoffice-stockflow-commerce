"use client";

import { COST_SHEET_PERMISSIONS } from "@/constants";
import { COST_STORAGE_KEYS } from "../../local-constants";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { COST_SHEET_LABELS } from "@/constants/labels-cost-sheet";
import { usePagedList } from "@/hooks/use-paged-list";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { EnterCostSheetDialog } from "../form/EnterCostSheetDialog";
import { CostSheetTable } from "./CostSheetTable";
import { ExpiringSheetTable } from "./ExpiringSheetTable";
import { useCostSheetFilters } from "./useCostSheetFilters";

const L = COST_SHEET_LABELS;
const TABS = ["sheets", "expiring"] as const;
const SORTABLE = new Set(["sku", "validUntil", "enteredAt"]);

function CostSheetListContent() {
  // UI only — the BE re-checks sales-cost-sheets:CREATE (the Accountant)
  const canCreate = useCan(COST_SHEET_PERMISSIONS.create);
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS).withDefault("sheets"));
  // `?create` opens the entry; `?create=<SKU>` comes from the queue with the SKU filled in
  const [createFor, setCreateFor] = useQueryState("create", parseAsString);
  const paged = usePagedList(COST_STORAGE_KEYS.sheetsList, SORTABLE);
  const filters = useCostSheetFilters(paged.resetPage);

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {canCreate && (
        <HeaderActions>
          <HeaderCreateButton
            tooltip={L.createTooltip}
            aria-label={`Tạo mới ${L.pageTitle.toLowerCase()}`}
            onClick={() => void setCreateFor("")}
          />
        </HeaderActions>
      )}
      <PageTabs<(typeof TABS)[number]>
        tabs={[
          { value: "sheets", label: L.tabs.sheets },
          { value: "expiring", label: L.tabs.expiring },
        ]}
        value={tab}
        onChange={(next) => void setTab(next)}
        idPrefix="cost-sheets"
        ariaLabel={L.pageTitle}
      />
      <PageTabPanel idPrefix="cost-sheets" value={tab}>
        {tab === "sheets" ? (
          <CostSheetTable filters={filters} paged={paged} />
        ) : (
          <ExpiringSheetTable />
        )}
      </PageTabPanel>
      {canCreate && createFor !== null && (
        <EnterCostSheetDialog sku={createFor} onClose={() => void setCreateFor(null)} />
      )}
    </div>
  );
}

/** Giá vốn & khung giá (ADR-0021): the sheets in force with their bands, and those about to expire. */
export function CostSheetList() {
  return (
    <PermissionBoundary permissions={[COST_SHEET_PERMISSIONS.viewPage]} variant="list">
      <CostSheetListContent />
    </PermissionBoundary>
  );
}
