"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FolderTree } from "lucide-react";

import {
  ADMIN_ROUTES,
  DESIGN_LIBRARY_KIND_LABELS,
  DESIGN_LIBRARY_KINDS,
  DESIGN_LIBRARY_LABELS as L,
  DESIGN_LIBRARY_PERMISSIONS,
} from "@/constants";

import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { libraryActions } from "@/features/design-library/lifecycle";
import { useLibraryGroups, useLibraryItems } from "@/features/design-library/queries";
import { pageAfterDelete } from "@/features/design-library/selectors";

import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";
import { TOOLBAR_ACTION_CLASS } from "@/components/shared/ListToolbar";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";
import { Button } from "@/components/ui/button";

import { libraryRowActions } from "./library-row-actions";
import { LibraryDialogs } from "./LibraryDialogs";
import { LibraryItemList } from "./LibraryItemList";
import { TextFontsProvider } from "./text-fonts";
import { useLibraryFilters } from "./useLibraryFilters";
import { useLibraryRowHandlers } from "./useLibraryRowHandlers";

import type { TextFonts } from "@/features/design-library/text/fonts";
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
  const router = useRouter();
  const [dialog, setDialog] = useState<LibraryDialog | null>(null);
  const rows = query.data?.items ?? [];
  const handlers = useLibraryRowHandlers(setDialog);

  const create = () => {
    if (!can.create) return;
    if (filters.kind === "TEXT") router.push(ADMIN_ROUTES.designLibrary.textCreate);
    else setDialog({ kind: "create", of: filters.kind });
  };

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      <HeaderActions>
        <HeaderCreateButton
          onClick={create}
          disabled={!can.create}
          aria-label={L.createAria}
          tooltip={can.create ? L.createTooltip[filters.kind] : L.createDenied}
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
 * Kho mẫu (docs 12 §4.13): nền lặp và hình thêm từ file SVG, mẫu chữ soạn trên màn riêng. `fonts` là phông của studio,
 * trang nạp vào vì `next/font` chỉ gọi được ở tầng app. Xem cần `design-library:VIEW_PAGE`;
 * thêm / sửa / xoá theo CREATE / UPDATE / DELETE.
 */
export function DesignLibraryPage({ fonts }: { fonts: TextFonts }) {
  return (
    <PermissionBoundary permissions={[DESIGN_LIBRARY_PERMISSIONS.viewPage]} variant="list">
      <TextFontsProvider value={fonts}>
        <DesignLibraryContent />
      </TextFontsProvider>
    </PermissionBoundary>
  );
}
