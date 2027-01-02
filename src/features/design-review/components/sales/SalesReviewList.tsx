"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserRoundCheck } from "lucide-react";

import {
  ADMIN_ROUTES,
  DESIGN_REVIEW_STORAGE_KEYS,
  DESIGN_ROUND_STATUS_LABELS,
  DESIGN_ROUND_STATUSES,
  DESIGN_SALES_REVIEW_LABELS as L,
  DESIGN_SALES_REVIEW_PERMISSIONS,
} from "@/constants";

import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { useServerList } from "@/hooks/use-server-list";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { useSalesReviews } from "@/features/design-review/sales-queries";
import { salesDone, salesProgress } from "@/features/design-review/sales-selectors";

import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";

import { REVIEW_ROUNDS_COPY } from "../copy";
import { ReviewListTable } from "../ReviewListTable";
import { ReviewListToolbar, useReviewToolbarFilters } from "../ReviewListToolbar";
import { useReviewHeaderFilters } from "../review-header-filters";
import {
  ROUND_COLUMN_LABELS,
  ROUND_COLUMNS,
  ROUND_LOCKED_COLUMNS,
  reviewRoundColumns,
} from "../review-round-columns";

import type { ReviewRound } from "@/features/design-review/types";
import type { ReviewFilterSpec } from "../review-header-filters";
import type { RoundColumnOptions } from "../review-round-columns";

const STATUS_OPTIONS = DESIGN_ROUND_STATUSES.map((value) => ({
  value,
  label: DESIGN_ROUND_STATUS_LABELS[value],
}));

/** Lọc trên header cột (chỉ trang đang xem — BE hàng đợi Sale chỉ nhận page / size / status). */
const HEADER_FILTERS: readonly ReviewFilterSpec<ReviewRound>[] = [
  { kind: "text", column: "project", label: "dự án", get: (row) => [row.projectName] },
  { kind: "text", column: "customer", label: "khách hàng", get: (row) => [row.customerName] },
  { kind: "date", column: "submittedAt", label: "ngày gửi", get: (row) => row.submittedAt },
];

/** "Còn chờ" của Sale = bản `roundState = SALES_REVIEW`; còn lại đã được Sale xử lý hoặc khách đã rút. */
const SALES_COLUMNS: RoundColumnOptions = {
  href: ADMIN_ROUTES.designSalesReviews.detail,
  progress: (row) => {
    const { waiting, decided } = salesProgress(row);
    return { waiting, decided };
  },
  done: salesDone,
};

function SalesReviewListContent() {
  const router = useRouter();
  const [now] = useState(() => new Date());
  const list = useServerList(DESIGN_REVIEW_STORAGE_KEYS.salesConfig, DESIGN_ROUND_STATUSES);
  // BE nhận MỘT `status` (WAITING / DECIDED); vắng = mọi lượt.
  const status = list.filters.status[0];
  const query = useSalesReviews({ page: list.apiPage, size: list.pageSize, status });
  const header = useReviewHeaderFilters("sales", HEADER_FILTERS);
  const toolbar = useReviewToolbarFilters<ReviewRound>(
    "sales",
    {
      searchText: (row) => [row.projectName, row.customerName],
      customer: (row) => row.customerName,
      since: (row) => row.submittedAt,
    },
    now,
  );
  const columnState = useColumnVisibility(DESIGN_REVIEW_STORAGE_KEYS.salesColumns, ROUND_COLUMNS, {
    locked: ROUND_LOCKED_COLUMNS,
  });
  const columns = withHeaderFilters(
    reviewRoundColumns(now, SALES_COLUMNS).filter((column) =>
      columnState.visible.some((key) => key === column.key),
    ),
    header.headerFilters,
  );

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.listTitle}</h1>
      <ReviewListToolbar
        filters={toolbar}
        status={{
          options: STATUS_OPTIONS,
          selected: list.filters.status.slice(0, 1),
          onToggle: (value) => list.filters.setStatus(status === value ? [] : [value]),
          onClear: () => list.filters.setStatus([]),
        }}
        rows={query.data?.items ?? []}
        customerOf={(row) => row.customerName}
        searchPlaceholder={L.search}
        columns={columnState}
        columnLabels={ROUND_COLUMN_LABELS}
        allColumns={ROUND_COLUMNS}
      />
      <ReviewListTable
        query={query}
        columns={columns}
        rowKey={(row) => row.id}
        onRowClick={(row) => router.push(ADMIN_ROUTES.designSalesReviews.detail(row.id))}
        noun="lượt"
        errorCopy={REVIEW_ROUNDS_COPY}
        empty={{
          icon: <UserRoundCheck className="size-8" />,
          title: L.emptyTitle,
          description: L.emptyDescription,
        }}
        matches={(row) => toolbar.matches(row) && header.matches(row)}
        filtering={toolbar.active || header.active}
        onClearFilters={() => {
          list.filters.setStatus([]);
          toolbar.clear();
          header.clear();
        }}
        pageSize={list.pageSize}
        onPageChange={list.goToPage}
        onPageSizeChange={list.changePageSize}
      />
    </div>
  );
}

/** Hàng đợi Sale cho người có `design-sales-reviews:READ` (SALES_STAFF, SALES_MANAGER, SYSTEM_ADMIN). */
export function SalesReviewList() {
  return (
    <PermissionBoundary permissions={[DESIGN_SALES_REVIEW_PERMISSIONS.read]} variant="list">
      <SalesReviewListContent />
    </PermissionBoundary>
  );
}
