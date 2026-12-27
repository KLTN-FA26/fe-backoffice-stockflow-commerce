"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FolderTree } from "lucide-react";

import { ADMIN_ROUTES, DESIGN_LIBRARY_LABELS as L } from "@/constants";

import { useLibraryGroups, useLibraryItems } from "@/features/design-library/queries";
import { pageAfterDelete } from "@/features/design-library/selectors";

import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";
import { TOOLBAR_ACTION_CLASS } from "@/components/shared/ListToolbar";
import { Button } from "@/components/ui/button";

import { libraryRowActions } from "./library-row-actions";
import { LibraryDialogs } from "./LibraryDialogs";
import { LibraryItemList } from "./LibraryItemList";
import { useLibraryFilters } from "./useLibraryFilters";
import { useLibraryRowHandlers } from "./useLibraryRowHandlers";

import type { DesignLibraryKind } from "@/constants";
import type { LibraryActions } from "@/features/design-library/lifecycle";
import type { LibraryDialog } from "./LibraryDialogs";

/** Tab Nền, Hình, Chữ: danh sách, hộp thoại thêm / sửa và nhóm mẫu. */
export function LibraryItemTab({ kind, can }: { kind: DesignLibraryKind; can: LibraryActions }) {
  const filters = useLibraryFilters(kind);
  const query = useLibraryItems(filters.params, { enabled: can.read });
  const groups = useLibraryGroups(kind, { enabled: can.read }).data ?? [];
  const router = useRouter();
  const [dialog, setDialog] = useState<LibraryDialog | null>(null);
  const rows = query.data?.items ?? [];
  const handlers = useLibraryRowHandlers(setDialog);

  const create = () => {
    if (!can.create) return;
    if (kind === "TEXT") router.push(ADMIN_ROUTES.designLibrary.textCreate);
    else setDialog({ kind: "create", of: kind });
  };

  return (
    <>
      <HeaderActions>
        <HeaderCreateButton
          onClick={create}
          disabled={!can.create}
          aria-label={L.createAria}
          tooltip={can.create ? L.createTooltip[kind] : L.createDenied}
        />
      </HeaderActions>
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
      <LibraryDialogs
        dialog={dialog}
        libraryKind={kind}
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
    </>
  );
}
