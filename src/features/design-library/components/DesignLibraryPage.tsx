"use client";

import { useState } from "react";
import { FolderTree } from "lucide-react";

import {
  DESIGN_LIBRARY_KIND_LABELS,
  DESIGN_LIBRARY_KINDS,
  DESIGN_LIBRARY_LABELS as L,
  DESIGN_LIBRARY_PERMISSIONS,
} from "@/constants";

import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { getLibrarySourceUrl } from "@/features/design-library/api";
import { libraryErrorMessage } from "@/features/design-library/errors";
import { libraryActions, nextLibraryStatus } from "@/features/design-library/lifecycle";
import { useSetLibraryItemStatus } from "@/features/design-library/mutations";
import { useLibraryGroups, useLibraryItems } from "@/features/design-library/queries";
import { pageAfterDelete } from "@/features/design-library/selectors";

import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";
import { TOOLBAR_ACTION_CLASS } from "@/components/shared/ListToolbar";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";
import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

import { libraryRowActions } from "./library-row-actions";
import { LibraryDialogs } from "./LibraryDialogs";
import { LibraryItemList } from "./LibraryItemList";
import { useLibraryFilters } from "./useLibraryFilters";

import type { LibraryRowHandlers } from "./library-row-actions";
import type { LibraryDialog } from "./LibraryDialogs";

const TABS = DESIGN_LIBRARY_KINDS.map((value) => ({
  value,
  label: DESIGN_LIBRARY_KIND_LABELS[value],
}));
const TAB_ID = "design-library";

function DesignLibraryContent() {
  const can = libraryActions(usePermissionChecker());
  const filters = useLibraryFilters();
  const query = useLibraryItems(filters.params, { enabled: can.read });
  const groups = useLibraryGroups(filters.kind, { enabled: can.read }).data ?? [];
  const toggle = useSetLibraryItemStatus();
  const [dialog, setDialog] = useState<LibraryDialog | null>(null);
  const rows = query.data?.items ?? [];
  const failed = (error: unknown) => toast.error(libraryErrorMessage(error));

  const handlers: LibraryRowHandlers = {
    onEdit: (item) => setDialog({ kind: "edit", item }),
    onReplace: (item) => setDialog({ kind: "replace", item }),
    onDelete: (item) => setDialog({ kind: "delete", item }),
    onDownload: (item) => {
      getLibrarySourceUrl(item.id).then(
        (url) => window.open(url, "_blank", "noopener,noreferrer"),
        failed,
      );
    },
    onToggle: (item) => {
      const active = nextLibraryStatus(item.status) === "ACTIVE";
      toggle.mutate(
        { id: item.id, version: item.version, active },
        {
          onSuccess: () => toast.success(active ? L.shown(item.name) : L.hidden(item.name)),
          onError: failed,
        },
      );
    },
  };

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      <HeaderActions>
        <HeaderCreateButton
          onClick={() => can.create && setDialog({ kind: "create" })}
          disabled={!can.create}
          aria-label={L.createAria}
          tooltip={can.create ? L.createTooltip : L.createDenied}
        />
      </HeaderActions>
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
          canRead={can.read}
          rowActions={(row) => libraryRowActions(row, can, handlers)}
          toolbarActions={
            (can.create || can.update) && (
              <Button
                type="button"
                variant="outline"
                className={TOOLBAR_ACTION_CLASS}
                onClick={() => setDialog({ kind: "groups" })}
              >
                <FolderTree className="text-dot-info size-3.5" aria-hidden />
                {L.groups}
              </Button>
            )
          }
        />
      </PageTabPanel>
      <LibraryDialogs
        dialog={dialog}
        libraryKind={filters.kind}
        rows={rows}
        groups={groups}
        can={can}
        onDeleted={() => {
          const page = filters.list.apiPage;
          const next = pageAfterDelete(page, rows.length);
          if (next !== page) filters.list.goToPage(next);
        }}
        onClose={() => setDialog(null)}
      />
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
