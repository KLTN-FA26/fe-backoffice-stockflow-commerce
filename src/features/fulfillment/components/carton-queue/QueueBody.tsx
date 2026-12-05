"use client";

import { PackageSearch } from "lucide-react";

import { UI_LABELS } from "@/constants";
import { useAuthStore } from "@/lib/auth";
import { IN_TABLE_EMPTY_CLASS } from "@/components/backoffice/ServerTableBody";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { RefetchBar } from "@/components/shared/RefetchBar";
import { Button } from "@/components/ui/button";

import { FulfillmentLoadError } from "../FulfillmentLoadError";
import { buildQueueColumns } from "./columns";
import { PAGE_SIZE_OPTIONS } from "./constants";
import { queueHeaderFilters } from "./queue-header-filters";

import type { CartonCheckQueueRow } from "../../carton-check-types";
import type { CartonCheckQueueState } from "./useCartonCheckQueueState";

const L = UI_LABELS.cartonCheck;

/**
 * Vùng bảng hàng chờ — tách các trạng thái (api-conventions §8): tải lần đầu, lỗi tải, chưa có đơn, bộ lọc không ra
 * kết quả, trang vượt quá dữ liệu.
 */
export function QueueBody({
  s,
  selfId,
  visible,
}: {
  s: CartonCheckQueueState;
  selfId: string | null;
  /** Cột đang bật (`useColumnVisibility`). */
  visible: readonly string[];
}) {
  const { query } = s;
  const selfName = useAuthStore((state) => state.user?.fullName ?? null);

  if (!s.canRead)
    return <FulfillmentLoadError inline scope="packing" error={null} kind="no-read" />;
  if (query.isError && !query.data) {
    return (
      <FulfillmentLoadError
        inline
        scope="packing"
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (query.isPending) {
    if (query.fetchStatus === "paused") {
      return (
        <FulfillmentLoadError
          inline
          scope="packing"
          error={null}
          kind="network"
          onRetry={() => void query.refetch()}
        />
      );
    }
    return <PageSkeleton variant="list" />;
  }
  // Rỗng vẫn giữ bảng + header, thông báo nằm trong thân bảng (backoffice-erp-ui A7)
  const searching = s.q.trim() !== "";
  let emptyTitle: string = L.emptyTitle;
  if (s.emptyState === "no-match") {
    emptyTitle = searching
      ? L.filters.searchNoMatchTitle(s.q.trim())
      : UI_LABELS.emptyList.noResultsTitle;
  }
  const empty =
    s.emptyState === "invalid-page" ? (
      <EmptyState
        className={IN_TABLE_EMPTY_CLASS}
        icon={<PackageSearch className="size-8" />}
        title={UI_LABELS.emptyList.invalidPageTitle}
        description={UI_LABELS.emptyList.invalidPageDescription}
        action={
          <Button type="button" variant="outline" size="sm" onClick={() => void s.setPage(1)}>
            {UI_LABELS.emptyList.firstPage}
          </Button>
        }
      />
    ) : (
      <EmptyState
        className={IN_TABLE_EMPTY_CLASS}
        icon={<PackageSearch className="size-8" />}
        title={emptyTitle}
        description={
          s.emptyState === "no-match" && searching
            ? L.filters.searchNoMatchDescription
            : L.emptyDescription
        }
        action={
          s.emptyState === "no-match" ? (
            <Button type="button" variant="outline" size="sm" onClick={s.clearFilters}>
              {L.clearFilters}
            </Button>
          ) : undefined
        }
      />
    );

  const page = query.data;
  const columns = withHeaderFilters(
    buildQueueColumns({ selfId, selfName, detailHref: s.detailHref }).filter((column) =>
      visible.includes(column.key),
    ),
    queueHeaderFilters(s),
  );
  return (
    <>
      <RefetchBar active={query.isFetching} label={L.refetching} />
      <DataTable<CartonCheckQueueRow>
        stickyHeader
        columns={columns}
        data={s.rows}
        rowKey={(row) => row.taskId}
        rowHighlight={(row) => s.highlight.phaseOf(row.taskId)}
        caption={`${UI_LABELS.common.showing} ${page.items.length} / ${page.totalElements} ${L.queueCaption}`}
        onRowClick={s.navigateToDetail}
        emptyState={empty}
        pageSize={s.config.pageSize}
        pageSizeOptions={PAGE_SIZE_OPTIONS}
        serverPagination={{
          page: page.page,
          size: page.size,
          totalElements: page.totalElements,
          totalPages: page.totalPages,
          hasNext: page.hasNext,
          hasPrevious: page.hasPrevious,
          onPageChange: (p) => void s.setPage(p + 1),
          onPageSizeChange: s.changePageSize,
        }}
      />
    </>
  );
}
