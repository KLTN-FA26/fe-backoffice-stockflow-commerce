"use client";

import Link from "next/link";
import { FilterX, Undo2 } from "lucide-react";

import {
  ADMIN_ROUTES,
  PUT_BACK_ERROR_MESSAGES,
  PUT_BACK_LABELS,
  UI_LABELS,
  WORKSPACE_PATHS,
} from "@/constants";
import { useWorkspaceHref } from "@/lib/workspace";
import { isOutOfDataScope } from "@/features/fulfillment/errors";
import { IN_TABLE_EMPTY_CLASS } from "@/components/backoffice/ServerTableBody";
import { ColumnFilterButton, withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { RefetchBar } from "@/components/shared/RefetchBar";
import { Button } from "@/components/ui/button";

import { FulfillmentLoadError } from "../FulfillmentLoadError";
import { PAGE_SIZE_OPTIONS } from "../list/constants";
import { putBackColumns } from "./put-back-columns";
import { PUT_BACK_FILTER_LABELS } from "./PutBackToolbar";
import { PUT_BACK_COLUMN_FILTERS } from "./usePutBackListState";

import type { PutBackRow } from "@/features/fulfillment/types";
import type { PutBackListState } from "./usePutBackListState";

const P = PUT_BACK_LABELS;
const F = UI_LABELS.fulfillment.filter;

/**
 * Vùng bảng hàng đợi (api-conventions §8): tải lần đầu, kho lọc ngoài phạm vi (403), lỗi tải, chưa có hàng
 * chờ, kho đang lọc không có hàng, từ khoá không khớp — mỗi kiểu một EmptyState; bảng phân trang ở client.
 */
export function PutBackTable({
  s,
  canAct,
  canOpenTask,
  onPutBack,
}: {
  s: PutBackListState;
  canAct: boolean;
  canOpenTask: boolean;
  onPutBack: (row: PutBackRow) => void;
}) {
  const { query } = s;
  const href = useWorkspaceHref();
  // Kho của tab ngoài phạm vi → BE 403 — dẫn về chọn kho khác
  if (query.isError && isOutOfDataScope(query.error)) {
    return (
      <EmptyState
        icon={<FilterX className="size-8" />}
        title={PUT_BACK_ERROR_MESSAGES.outOfScope}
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
        scope="picking"
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (query.isPending) return <PageSkeleton variant="list" />;
  // Rỗng vẫn giữ bảng + header, thông báo nằm trong thân bảng (backoffice-erp-ui A7)
  const empty =
    s.emptyState === "no-match" ? (
      <EmptyState
        className={IN_TABLE_EMPTY_CLASS}
        icon={<FilterX className="size-8" />}
        title={P.noMatch}
        description={P.noMatchDescription}
        action={
          <Button type="button" variant="outline" size="sm" onClick={s.clearFilters}>
            {F.clear}
          </Button>
        }
      />
    ) : (
      <EmptyState
        className={IN_TABLE_EMPTY_CLASS}
        icon={<Undo2 className="size-8" />}
        title={P.emptyInWarehouse}
      />
    );
  return (
    <>
      <RefetchBar active={query.isFetching} label={P.title} />
      <DataTable
        stickyHeader
        columns={withHeaderFilters(
          putBackColumns({
            canAct,
            canOpenTask,
            onPutBack,
            taskHref: (taskId) => href(WORKSPACE_PATHS.pickingTask(taskId)),
          }),
          Object.fromEntries(
            PUT_BACK_COLUMN_FILTERS.map((key) => [
              key,
              <ColumnFilterButton
                key={key}
                label={PUT_BACK_FILTER_LABELS[key]}
                value={s.columnFilters[key]}
                placeholder={P.columnSearch(PUT_BACK_FILTER_LABELS[key])}
                onChange={(value) => s.setColumnFilter(key, value)}
              />,
            ]),
          ),
        )}
        data={s.rows}
        rowKey={(row) => row.lineId}
        caption={`${P.title}: ${s.rows.length} dòng`}
        emptyState={empty}
        pageSizeOptions={PAGE_SIZE_OPTIONS}
      />
    </>
  );
}
