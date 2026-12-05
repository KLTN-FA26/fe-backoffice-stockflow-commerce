"use client";

import Link from "next/link";
import { FilterX, PackageSearch } from "lucide-react";

import { ADMIN_ROUTES, UI_LABELS } from "@/constants";
import { isOutOfDataScope } from "@/features/fulfillment/errors";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { RefetchBar } from "@/components/shared/RefetchBar";
import { Button } from "@/components/ui/button";

import { FulfillmentLoadError } from "../FulfillmentLoadError";
import { PAGE_SIZE_OPTIONS } from "./constants";

import type { FulfillmentTask } from "@/features/fulfillment/types";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { TaskListState } from "./useTaskListState";

const { fulfillment } = UI_LABELS;
const F = fulfillment.filter;

/**
 * Vùng bảng — tách các trạng thái (api-conventions §8): tải lần đầu, lỗi tải, kho lọc ngoài phạm vi,
 * chưa có task, lọc không ra kết quả (EmptyState riêng + Bỏ lọc), trang vượt quá dữ liệu.
 * Hai loại rỗng nằm TRONG bảng (`DataTable emptyState`) để header — và nút lọc người được gán trên header — vẫn còn
 * (data-table-mode-a §4.1). EmptyState không lặp lại nút tạo task — nút duy nhất nằm trên thanh breadcrumb.
 */
export function TaskListBody({
  s,
  columns,
}: {
  s: TaskListState;
  columns: ColumnDef<FulfillmentTask>[];
}) {
  const { query, scope } = s;
  const title = scope === "picking" ? fulfillment.pickingTitle : fulfillment.packingTitle;

  if (!s.canRead) return <FulfillmentLoadError inline scope={scope} error={null} kind="no-read" />;
  // Kho của tab ngoài phạm vi → BE 403 (SCRUM-466), không phải lỗi tải chung — dẫn về chọn kho khác
  if (query.isError && isOutOfDataScope(query.error)) {
    return (
      <EmptyState
        icon={<FilterX className="size-8" />}
        title={F.outOfScope}
        action={
          <Button type="button" variant="outline" size="sm" asChild>
            <Link href={ADMIN_ROUTES.warehouseMap.root}>
              {UI_LABELS.warehouseMap.workspace.backToChooser}
            </Link>
          </Button>
        }
      />
    );
  }
  if (query.isError) {
    return (
      <FulfillmentLoadError
        inline
        scope={scope}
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
          scope={scope}
          error={null}
          kind="network"
          onRetry={() => void query.refetch()}
        />
      );
    }
    return <PageSkeleton variant="list" />;
  }
  if (s.emptyState === "invalid-page") {
    return (
      <EmptyState
        icon={<PackageSearch className="size-8" />}
        title="Trang không còn dữ liệu"
        description="Trang hiện tại vượt quá số trang có dữ liệu."
        action={
          <Button type="button" variant="outline" size="sm" onClick={() => void s.setPage(1)}>
            Về trang đầu
          </Button>
        }
      />
    );
  }

  const page = query.data;
  const empty =
    s.emptyState === "no-match" ? (
      <EmptyState
        icon={<FilterX className="size-8" />}
        title={s.q.trim() ? F.searchNoMatchTitle(s.q.trim()) : F.noMatchTitle}
        description={s.q.trim() ? F.searchNoMatchDescription : F.noMatchDescription}
        action={
          <Button type="button" variant="outline" size="sm" onClick={s.clearFilters}>
            {F.clear}
          </Button>
        }
      />
    ) : (
      <EmptyState
        icon={<PackageSearch className="size-8" />}
        title={UI_LABELS.fulfillment.taskEmptyTitle}
        description="Chưa có đơn nào được đưa vào xuất kho trong phạm vi bạn được xem."
      />
    );
  return (
    <>
      <RefetchBar active={query.isFetching} label={`Đang tải lại ${title.toLowerCase()}`} />
      <DataTable
        stickyHeader
        columns={columns}
        data={s.rows}
        rowKey={(row) => row.taskId}
        caption={UI_LABELS.fulfillment.taskTableCaption(page.items.length, page.totalElements)}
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
