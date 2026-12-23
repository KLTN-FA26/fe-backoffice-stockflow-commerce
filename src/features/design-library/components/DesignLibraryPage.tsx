"use client";

import {
  DESIGN_LIBRARY_KIND_LABELS,
  DESIGN_LIBRARY_KINDS,
  DESIGN_LIBRARY_LABELS as L,
  DESIGN_LIBRARY_PERMISSIONS,
} from "@/constants";

import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { libraryActions } from "@/features/design-library/lifecycle";
import { useLibraryGroups, useLibraryItems } from "@/features/design-library/queries";

import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { LibraryItemList } from "./LibraryItemList";
import { useLibraryFilters } from "./useLibraryFilters";

const TABS = DESIGN_LIBRARY_KINDS.map((value) => ({
  value,
  label: DESIGN_LIBRARY_KIND_LABELS[value],
}));
const TAB_ID = "design-library";

function DesignLibraryContent() {
  const actions = libraryActions(usePermissionChecker());
  const filters = useLibraryFilters();
  const query = useLibraryItems(filters.params, { enabled: actions.read });
  const groups = useLibraryGroups(filters.kind, { enabled: actions.read }).data ?? [];

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      <PageTabs
        tabs={TABS}
        value={filters.kind}
        onChange={filters.setKind}
        idPrefix={TAB_ID}
        ariaLabel={L.tabsLabel}
      />
      <PageTabPanel idPrefix={TAB_ID} value={filters.kind}>
        <LibraryItemList
          filters={filters}
          groups={groups}
          query={query}
          canRead={actions.read}
          rowActions={() => []}
        />
      </PageTabPanel>
    </div>
  );
}

/**
 * Kho mẫu (docs 12 §4.13): nền lặp và hình khách dùng trong studio, thêm từ file SVG. Xem cần `design-library:VIEW_PAGE`;
 * thêm / sửa / xoá theo CREATE / UPDATE / DELETE.
 */
export function DesignLibraryPage() {
  return (
    <PermissionBoundary permissions={[DESIGN_LIBRARY_PERMISSIONS.viewPage]} variant="list">
      <DesignLibraryContent />
    </PermissionBoundary>
  );
}
