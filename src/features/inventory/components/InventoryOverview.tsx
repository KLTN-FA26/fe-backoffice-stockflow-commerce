"use client";

import { useState } from "react";

import { INVENTORY_LABELS } from "@/constants/inventory";
import { INVENTORY_OVERVIEW_PERMISSIONS } from "@/constants/permissions";

import { EmptyState } from "@/components/shared/EmptyState";

import { InventoryOffline } from "./InventoryFeedback";
import { InventoryPermissionGate } from "./InventoryPermissionGate";
import { InventorySkuLookup } from "./InventorySkuLookup";
import { SkuStockSections } from "./SkuStockSections";

const { stockRead, reservationRead } = INVENTORY_OVERVIEW_PERMISSIONS;

/**
 * Inventory Overview (SCRUM-438). Opens with stock READ or reservation READ. Each section is mounted only for its own permission, so no request is ever sent and then
 * hidden. UI-only — the backend re-checks every read (@RequiresPermission, InventoryController).
 */
export function InventoryOverview() {
  return (
    <InventoryPermissionGate anyOf={[stockRead, reservationRead]} variant="list">
      <InventoryOverviewContent />
    </InventoryPermissionGate>
  );
}

function InventoryOverviewContent() {
  const [activeSku, setActiveSku] = useState<string | null>(null);

  return (
    // Giao diện kiểu Vercel (globals.css `.surface-soft`): không tiêu đề hiển thị — breadcrumb là tên trang.
    <div className="surface-soft space-y-[var(--card-pad)]">
      <h1 className="sr-only">{INVENTORY_LABELS.overviewTitle}</h1>
      <InventoryOffline />
      <InventorySkuLookup activeSku={activeSku} onSubmit={setActiveSku} />
      {activeSku === null ? (
        <EmptyState
          title={INVENTORY_LABELS.skuPrompt}
          description={INVENTORY_LABELS.skuPromptDescription}
        />
      ) : (
        // SKU mới bỏ kho đã chọn, trang và bộ lọc của mọi mục — `key` theo SKU
        <SkuStockSections key={activeSku} sku={activeSku} />
      )}
    </div>
  );
}
