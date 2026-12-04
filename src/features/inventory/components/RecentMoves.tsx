"use client";

import Link from "next/link";
import { cn } from "cn";
import { BookOpen } from "lucide-react";

import { INVENTORY_LABELS, INVENTORY_PAGE_SIZES, INVENTORY_ROUTES } from "@/constants/inventory";
import { MOVE_LABELS } from "@/constants/move";
import { INVENTORY_PERMISSIONS } from "@/constants/permissions";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { hasPermission, useMyPermissions } from "@/lib/auth";

import { IN_TABLE_EMPTY_CLASS } from "@/components/backoffice/ServerTableBody";
import {
  ColumnFilterButton,
  HeaderOptionFilter,
  withHeaderFilters,
} from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  ListFilterColumn,
  ListToolbar,
  TOOLBAR_ACTION_CLASS,
} from "@/components/shared/ListToolbar";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { RefetchBar } from "@/components/shared/RefetchBar";
import { Button } from "@/components/ui/button";

import { useMovements } from "../queries";
import { movementsWithStatus } from "../selectors";
import {
  InventoryError,
  InventoryInvalidPage,
  InventoryNoFilterResults,
} from "./InventoryFeedback";
import { isInvalidPage, serverPage } from "./inventory-page";
import {
  RECENT_MOVE_COLUMN_OPTIONS,
  RECENT_MOVE_COLUMNS,
  recentMoveSummary,
  STOCK_STATUS_OPTIONS,
  useRecentMoveFilters,
} from "./recent-move-filters";

import type { ReactNode } from "react";
import type { RecentMoveFilters } from "./recent-move-filters";

const SECONDARY_ACTION_CLASS = cn(
  "border-border-default bg-bg-surface text-ink-primary hover:bg-bg-muted",
  TOOLBAR_ACTION_CLASS,
);
const DEBOUNCE_MS = 300;

/**
 * Danh sách chính của trang Di chuyển nội bộ: các lần chuyển vị trí của một kho — sổ kho lọc `type=MOVE` + `warehouseId`
 * (BE `GET /inventory/movements`, inventory-stock-movements:READ), mới nhất trước, phân trang server. Ô tìm chính theo LPN,
 * lọc SKU / vị trí trên header cột (backoffice-erp-ui A2–A5) — đều gửi BE. Toolbar có link "Xem sổ kho" + `actions` tuỳ
 * trang (nút tạo lệnh nằm trên thanh breadcrumb, do trang ghép). Không có quyền đọc sổ kho → thân trang chỉ là ghi chú,
 * không gọi API.
 */
export function RecentMoves({
  warehouseId,
  actions,
}: {
  warehouseId: string;
  actions?: ReactNode;
}) {
  const permissions = useMyPermissions();
  const state = useRecentMoveFilters();
  // Nothing while the permissions load: a user who may read the ledger must not see "no access".
  if (permissions.isPending) return null;
  const canRead = hasPermission(permissions.data, INVENTORY_PERMISSIONS.movementRead);
  return (
    <>
      {/* "Bộ lọc" (trạng thái) + "Ẩn hiện cột" ở thanh cấu hình kiểu Vercel (backoffice-erp-ui A3–A4) */}
      <ListToolbar<string, string, string>
        search={canRead ? state.lpn : undefined}
        onSearchChange={canRead ? state.setLpn : undefined}
        searchPlaceholder={MOVE_LABELS.recentSearchPlaceholder}
        summaryItems={canRead ? recentMoveSummary(state) : []}
        note={state.status ? MOVE_LABELS.recentStatusPageOnly : undefined}
        filterPanel={
          canRead ? (
            <ListFilterColumn
              title={INVENTORY_LABELS.status}
              searchPlaceholder={INVENTORY_LABELS.optionSearch}
              emptyText={INVENTORY_LABELS.optionEmpty}
              options={STOCK_STATUS_OPTIONS}
              isChecked={(value) => value === state.status}
              onSelect={(value) => state.setStatus(value === state.status ? null : value)}
            />
          ) : undefined
        }
        hasPanelFilter={state.status !== null}
        onClearPanelFilters={() => state.setStatus(null)}
        columnOptions={canRead ? RECENT_MOVE_COLUMN_OPTIONS : undefined}
        selectedColumns={state.columns.visible}
        defaultColumns={state.columns.defaults}
        lockedColumns={state.columns.locked}
        visibleColumnCount={state.columns.visible.length}
        onToggleColumn={state.columns.toggle}
        onResetColumns={state.columns.reset}
        hasColumnConfig={state.columns.hasColumnConfig}
        controlsIn="summary"
        onResetAll={() => {
          state.resetAll();
          state.columns.reset();
        }}
        resetDisabled={!state.hasFilters && !state.columns.hasColumnConfig}
        actions={
          <>
            {canRead && (
              <Button asChild variant="outline" size="sm" className={SECONDARY_ACTION_CLASS}>
                <Link href={INVENTORY_ROUTES.movements}>
                  <BookOpen className="text-dot-info size-3.5" />
                  {MOVE_LABELS.recentAll}
                </Link>
              </Button>
            )}
            {actions}
          </>
        }
      />
      {canRead ? (
        <RecentMovesList warehouseId={warehouseId} state={state} />
      ) : (
        <p className="text-ink-secondary text-sm">{MOVE_LABELS.recentUnavailable}</p>
      )}
    </>
  );
}

function RecentMovesList({
  warehouseId,
  state,
}: {
  warehouseId: string;
  state: RecentMoveFilters;
}) {
  // Ô gõ ghi URL ngay; request dùng giá trị debounce như các trang danh sách khác
  const lpn = useDebouncedValue(state.lpn.trim(), DEBOUNCE_MS);
  const sku = useDebouncedValue(state.filters.sku.trim(), DEBOUNCE_MS);
  const location = useDebouncedValue(state.filters.location.trim(), DEBOUNCE_MS);
  const query = useMovements({
    page: state.page - 1,
    size: state.size,
    type: "MOVE",
    warehouseId,
    lpn: lpn || undefined,
    sku: sku || undefined,
    location: location || undefined,
  });
  if (query.isLoading) return <PageSkeleton variant="list" />;
  if (query.isError)
    return <InventoryError error={query.error} retry={() => void query.refetch()} />;
  if (!query.data) return null;
  // BE `location` khớp vị trí đi HOẶC đến → một bộ lọc, hiện ở cả hai cột (data-table-mode-a §4.1)
  const locationFilter = (
    <ColumnFilterButton
      label={INVENTORY_LABELS.location}
      value={state.filters.location}
      placeholder={MOVE_LABELS.recentColumnSearch(INVENTORY_LABELS.location)}
      onChange={(value) => void state.setFilters({ location: value })}
    />
  );
  const visible = RECENT_MOVE_COLUMNS.filter((c) => state.columns.visible.includes(c.key));
  const columns = withHeaderFilters(visible, {
    sku: (
      <ColumnFilterButton
        label={INVENTORY_LABELS.sku}
        value={state.filters.sku}
        placeholder={MOVE_LABELS.recentColumnSearch(INVENTORY_LABELS.sku)}
        onChange={(value) => void state.setFilters({ sku: value })}
      />
    ),
    fromLocation: locationFilter,
    toLocation: locationFilter,
    // Cùng khoá URL với bảng "Bộ lọc"; lọc trên trang đang xem (BE không có tham số trạng thái)
    status: (
      <HeaderOptionFilter
        label={INVENTORY_LABELS.status}
        value={state.status}
        options={STOCK_STATUS_OPTIONS}
        onChange={state.setStatus}
        searchPlaceholder={INVENTORY_LABELS.optionSearch}
        emptyLabel={INVENTORY_LABELS.optionEmpty}
      />
    ),
  });
  // Rỗng vẫn giữ bảng + header (còn nút lọc cột), thông báo nằm trong thân bảng (backoffice-erp-ui A7)
  const empty = isInvalidPage(query.data) ? (
    <InventoryInvalidPage
      className={IN_TABLE_EMPTY_CLASS}
      toFirstPage={() => void state.setPage(1)}
    />
  ) : state.hasFilters ? (
    <InventoryNoFilterResults className={IN_TABLE_EMPTY_CLASS} reset={state.resetAll} />
  ) : (
    <EmptyState className={IN_TABLE_EMPTY_CLASS} title={MOVE_LABELS.recentEmpty} />
  );
  return (
    <section aria-label={MOVE_LABELS.recentTitle} aria-busy={query.isFetching}>
      <RefetchBar active={query.isFetching} label={MOVE_LABELS.recentFetching} className="mb-2" />
      <DataTable
        stickyHeader
        columns={columns}
        data={movementsWithStatus(query.data.items, state.status)}
        rowKey={(row) => row.movementId}
        caption={MOVE_LABELS.recentTitle}
        emptyState={empty}
        pageSize={state.size}
        pageSizeOptions={INVENTORY_PAGE_SIZES}
        serverPagination={serverPage(query.data, state)}
      />
    </section>
  );
}
