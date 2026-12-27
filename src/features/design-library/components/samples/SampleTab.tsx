"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LayoutTemplate } from "lucide-react";

import {
  ADMIN_ROUTES,
  DESIGN_LIBRARY_ERROR_COPY,
  DESIGN_LIBRARY_LABELS as L,
  LIBRARY_SAMPLE_LABELS as S,
  SAMPLE_STORAGE_KEYS,
} from "@/constants";

import { useColumnVisibility } from "@/hooks/use-column-visibility";

import { useLibrarySamples } from "@/features/design-library/queries";
import { pageAfterDelete } from "@/features/design-library/selectors";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";

import { libraryRowActions } from "../library-row-actions";
import { LibraryDeleteDialog } from "../LibraryDeleteDialog";
import { useLibraryRowHandlers } from "../useLibraryRowHandlers";
import { SAMPLE_COLUMNS, SAMPLE_LOCKED_COLUMNS, sampleColumns } from "./sample-columns";
import { sampleHeaderFilters } from "./sample-header-filters";
import { SampleListToolbar } from "./SampleListToolbar";
import { useSampleFilters } from "./useSampleFilters";

import type { LibraryActions } from "@/features/design-library/lifecycle";
import type { LibraryEntry } from "@/features/design-library/types";

/** Tab Mẫu (docs 12 §4.13 bước 51–53): các mẫu khách bấm một lần là có thiết kế. Thêm và sửa trên màn soạn riêng. */
export function SampleTab({ can }: { can: LibraryActions }) {
  const router = useRouter();
  const filters = useSampleFilters();
  const query = useLibrarySamples(filters.params, { enabled: can.read });
  const rows = query.data?.items ?? [];
  const [deleting, setDeleting] = useState<LibraryEntry | null>(null);
  // Tab này chỉ mở hộp xoá: sửa và nhân bản sang màn soạn
  const handlers = useLibraryRowHandlers(({ item }) => setDeleting(item));
  const columnState = useColumnVisibility(SAMPLE_STORAGE_KEYS.columns, SAMPLE_COLUMNS, {
    locked: SAMPLE_LOCKED_COLUMNS,
  });
  const columns = withHeaderFilters(
    sampleColumns((row) => libraryRowActions(row, can, handlers)).filter((column) =>
      columnState.visible.some((key) => key === column.key),
    ),
    sampleHeaderFilters(filters),
  );
  const { list } = filters;

  return (
    <>
      <HeaderActions>
        <HeaderCreateButton
          onClick={() => can.create && router.push(ADMIN_ROUTES.designLibrary.sampleCreate)}
          disabled={!can.create}
          aria-label={L.createAria}
          tooltip={can.create ? S.createTooltip : L.createDenied}
        />
      </HeaderActions>
      {can.read && <SampleListToolbar filters={filters} columns={columnState} />}
      <ServerTableBody
        query={query}
        canRead={can.read}
        columns={columns}
        rowKey={(row) => row.id}
        noun={L.noun}
        errorCopy={DESIGN_LIBRARY_ERROR_COPY}
        hasFilters={filters.hasFilters}
        onClearFilters={filters.clear}
        rowFilter={filters.rowFilter}
        empty={{
          icon: <LayoutTemplate className="size-8" />,
          title: S.emptyTitle,
          description: S.emptyDescription,
        }}
        pageSize={list.pageSize}
        onPageChange={list.goToPage}
        onPageSizeChange={list.changePageSize}
        sorting={filters.sorting}
        stickyHeader
        emptyInTable
      />
      {deleting && (
        <LibraryDeleteDialog
          item={rows.find((row) => row.id === deleting.id) ?? deleting}
          onDeleted={() => {
            const next = pageAfterDelete(list.apiPage, rows.length);
            if (next !== list.apiPage) list.goToPage(next);
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
