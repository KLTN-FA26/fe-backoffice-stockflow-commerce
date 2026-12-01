"use client";

import Link from "next/link";
import { cn } from "cn";
import { parseAsString, useQueryState } from "nuqs";
import { BookOpen } from "lucide-react";

import {
  INVENTORY_LABELS,
  INVENTORY_PAGE_SIZES,
  INVENTORY_ROUTES,
  INVENTORY_STORAGE_KEYS,
  STOCK_MOVEMENT_LABELS,
} from "@/constants/inventory";
import { MOVE_LABELS } from "@/constants/move";
import { INVENTORY_PERMISSIONS } from "@/constants/permissions";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { hasPermission, useMyPermissions } from "@/lib/auth";

import { IN_TABLE_EMPTY_CLASS } from "@/components/backoffice/ServerTableBody";
import { ColumnFilterButton, withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListToolbar, TOOLBAR_ACTION_CLASS } from "@/components/shared/ListToolbar";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { RefetchBar } from "@/components/shared/RefetchBar";
import { Button } from "@/components/ui/button";

import { useMovements } from "../queries";
import { useInventoryListFilters } from "../use-list-filters";
import {
  InventoryError,
  InventoryInvalidPage,
  InventoryNoFilterResults,
} from "./InventoryFeedback";
import { buildMovementColumns } from "./inventory-columns";
import { isInvalidPage, serverPage } from "./inventory-page";

import type { ReactNode } from "react";
import type { ListSummaryItem } from "@/components/shared/ListToolbar";

// Mọi dòng đều là MOVE (ghi chú "Loại biến động" đã nói) — bỏ cột loại để bảng gọn, đỡ cuộn ngang
const MOVEMENT_COLUMNS = buildMovementColumns().filter((column) => column.key !== "type");
const SECONDARY_ACTION_CLASS = cn(
  "border-border-default bg-bg-surface text-ink-primary hover:bg-bg-muted",
  TOOLBAR_ACTION_CLASS,
);
const NOTE = `${INVENTORY_LABELS.movementType}: ${STOCK_MOVEMENT_LABELS.MOVE}`;
const DEBOUNCE_MS = 300;

/** Bộ lọc của danh sách: LPN (ô tìm chính), SKU / vị trí (header cột) — đều là tham số BE, nằm trên URL. */
function useRecentMoveFilters() {
  const list = useInventoryListFilters(INVENTORY_STORAGE_KEYS.recentMoves);
  const [lpn, setLpnParam] = useQueryState("lpn", parseAsString.withDefault(""));
  const setLpn = (value: string) => {
    void setLpnParam(value || null);
    void list.setPage(1);
  };
  return {
    ...list,
    lpn,
    setLpn,
    hasFilters: list.hasFilters || lpn.trim() !== "",
    resetAll: () => {
      void setLpnParam(null);
      void list.reset();
    },
  };
}
type RecentMoveFilters = ReturnType<typeof useRecentMoveFilters>;

function summaryItems(state: RecentMoveFilters): ListSummaryItem[] {
  const { sku, location } = state.filters;
  const columnSearch = [
    sku.trim() && `${INVENTORY_LABELS.sku} “${sku.trim()}”`,
    location.trim() && `${INVENTORY_LABELS.location} “${location.trim()}”`,
  ].filter(Boolean);
  return [
    ...(state.lpn.trim()
      ? [
          {
            label: MOVE_LABELS.recentSummarySearch,
            value: `“${state.lpn.trim()}”`,
            active: true,
            onClear: () => state.setLpn(""),
          },
        ]
      : []),
    ...(columnSearch.length
      ? [
          {
            label: MOVE_LABELS.recentSummaryColumnSearch,
            value: columnSearch.join(", "),
            active: true,
            onClear: () => void state.setFilters({ sku: "", location: "" }),
          },
        ]
      : []),
  ];
}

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
      {/* Không có nút Bộ lọc / Ẩn hiện cột → thanh Cấu hình chỉ hiện khi có lọc đang bật (WF4 UX S01-3) */}
      <ListToolbar
        search={canRead ? state.lpn : undefined}
        onSearchChange={canRead ? state.setLpn : undefined}
        searchPlaceholder={MOVE_LABELS.recentSearchPlaceholder}
        summaryItems={canRead ? summaryItems(state) : []}
        note={NOTE}
        onResetAll={state.resetAll}
        resetDisabled={!state.hasFilters}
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
  const columns = withHeaderFilters(MOVEMENT_COLUMNS, {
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
        data={query.data.items}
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
