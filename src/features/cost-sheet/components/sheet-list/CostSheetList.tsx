"use client";

import { COST_SHEET_PERMISSIONS, STORAGE_KEYS } from "@/constants";
import { parseAsStringLiteral, useQueryState } from "nuqs";

import { COST_SHEET_LABELS } from "@/constants/labels-cost-sheet";
import { usePagedList } from "@/hooks/use-paged-list";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { CostSheetTable } from "./CostSheetTable";
import { ExpiringSheetTable } from "./ExpiringSheetTable";
import { useCostSheetFilters } from "./useCostSheetFilters";

const L = COST_SHEET_LABELS;
const TABS = ["sheets", "expiring"] as const;
const SORTABLE = new Set(["sku", "validUntil", "enteredAt"]);

function CostSheetListContent() {
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS).withDefault("sheets"));
  const paged = usePagedList(STORAGE_KEYS.adminCostSheetsConfig, SORTABLE);
  const filters = useCostSheetFilters(paged.resetPage);

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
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
    </div>
  );
}

/**
 * Giá vốn & khung giá (ADR-0021): the sheets in force with their bands, and those about to expire. Nothing is created
 * here: costs are entered on a pricing request (HOP-DONG-API §4.4, `CostingScreen`).
 */
export function CostSheetList() {
  return (
    <PermissionBoundary permissions={[COST_SHEET_PERMISSIONS.viewPage]} variant="list">
      <CostSheetListContent />
    </PermissionBoundary>
  );
}
