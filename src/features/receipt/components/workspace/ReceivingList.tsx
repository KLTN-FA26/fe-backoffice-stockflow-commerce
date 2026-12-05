"use client";

import { useRouter } from "next/navigation";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { Inbox } from "lucide-react";

import {
  GOODS_RECEIPT_PERMISSIONS,
  RECEIPT_STATUS,
  RECEIPT_TYPE,
  RECEIVING_LABELS,
  STORAGE_KEYS,
  UI_LABELS,
  WORKSPACE_PATHS,
} from "@/constants";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { usePagedList } from "@/hooks/use-paged-list";
import { useRowHighlight } from "@/hooks/use-row-highlight";
import { useCan } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useWorkspaceHref, useWorkspaceWarehouse } from "@/lib/workspace";
import { useGoodsReceipts } from "@/features/receipt/queries";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { PageTabs } from "@/components/shared/PageTabs";

import { CreateReceiptAction } from "../create/CreateReceiptAction";
import {
  DEFAULT_RECEIVING_TAB,
  LOCKED_RECEIVING_COLUMNS,
  RECEIVING_COLUMNS,
  RECEIVING_TABS,
  ReceivingToolbar,
} from "./ReceivingToolbar";
import { receivingColumns } from "./receiving-columns";
import { useReceivingFilters } from "./useReceivingFilters";

import type { GoodsReceiptRow } from "@/features/receipt/types";

const L = RECEIVING_LABELS;
const NO_SORT = new Set<string>();
const COLUMN_OPTIONS = { locked: LOCKED_RECEIVING_COLUMNS };
const TABS = RECEIVING_TABS.map((value) => ({ value, label: L.tabs[value] }));

/** Phiếu hàng hoàn mở màn quét LPN riêng (docs 03 §4.2); còn lại là phiếu theo Đơn sản xuất (§4.1). */
export function receivingPathOf(row: Pick<GoodsReceiptRow, "id" | "receiptType">): string {
  return row.receiptType === RECEIPT_TYPE.RETURN
    ? WORKSPACE_PATHS.receivingReturn(row.id)
    : WORKSPACE_PATHS.receivingReceipt(row.id);
}

function ReceivingListContent() {
  const router = useRouter();
  const warehouse = useWorkspaceWarehouse();
  const href = useWorkspaceHref();
  // READ = đọc dữ liệu (tách khỏi VIEW_PAGE — BE ADR-0004): thiếu thì không gọi API
  const canRead = useCan(GOODS_RECEIPT_PERMISSIONS.read);
  const paged = usePagedList(STORAGE_KEYS.adminReceivingConfig, NO_SORT);
  const filters = useReceivingFilters(paged.resetPage);
  const [tab, setTab] = useQueryState(
    "tab",
    parseAsStringLiteral(RECEIVING_TABS).withDefault(DEFAULT_RECEIVING_TAB),
  );
  // Cột đang hiện — sở thích cá nhân, localStorage (state-persistence), khoá riêng với số dòng / trang
  const columnState = useColumnVisibility(
    STORAGE_KEYS.adminReceivingColumns,
    RECEIVING_COLUMNS,
    COLUMN_OPTIONS,
  );
  const query = useGoodsReceipts(
    {
      page: paged.apiPage,
      size: paged.pageSize,
      // Kho lấy từ URL của tab — không có ô chọn kho trong màn (spec 2026-11-22 §2)
      warehouseId: warehouse.id,
      status: tab === "draft" ? [RECEIPT_STATUS.DRAFT] : undefined,
      ...filters.params,
    },
    { enabled: canRead },
  );
  // Vào bằng nút của toast (`?highlight=<id phiếu>`): phiếu vừa chạm tới nổi lên rồi mờ
  const highlight = useRowHighlight(!!query.data);
  const open = (row: GoodsReceiptRow) => router.push(href(receivingPathOf(row)));
  const detailHref = (id: string) => href(WORKSPACE_PATHS.receivingReceipt(id));
  const columns = receivingColumns({
    visible: columnState.visible,
    filters,
    open,
    hrefOf: (row) => href(receivingPathOf(row)),
  });

  return (
    <div className="surface-soft space-y-3">
      <h1 className="sr-only">{`${L.title} — ${warehouse.prefix}`}</h1>
      {/* Lập phiếu nhập ngay tại màn nhận hàng của kho — nút "Tạo mới" trên thanh breadcrumb (backoffice-erp-ui A1) */}
      <CreateReceiptAction header detailHref={detailHref} warehouseId={warehouse.id} />
      {canRead && (
        <PageTabs
          tabs={TABS}
          value={tab}
          idPrefix="receiving-status"
          ariaLabel={L.tabsAria}
          onChange={(next) => {
            void setTab(next);
            paged.resetPage();
          }}
        />
      )}
      {canRead && <ReceivingToolbar filters={filters} columns={columnState} />}
      <ServerTableBody
        query={query}
        canRead={canRead}
        columns={columns}
        rowKey={(row) => row.id}
        rowHighlight={(row) => highlight.phaseOf(row.id)}
        onRowClick={open}
        noun={L.noun}
        errorCopy={UI_LABELS.receipt}
        // Tab là góc nhìn có sẵn, không phải bộ lọc — chỉ tìm / lọc cột làm rỗng thành "không tìm thấy"
        hasFilters={filters.hasFilters}
        onClearFilters={filters.reset}
        empty={{
          icon: <Inbox className="size-8" />,
          title: tab === "draft" ? L.emptyDraftTitle : L.emptyAllTitle,
          description: L.emptyDescription,
          // Trạng thái trống có ngay nút Lập phiếu nhập (nút tự ẩn khi không có quyền lập)
          action: (
            <CreateReceiptAction
              handleLink={false}
              warehouseId={warehouse.id}
              detailHref={detailHref}
            />
          ),
        }}
        pageSize={paged.pageSize}
        onPageChange={paged.goToPage}
        onPageSizeChange={paged.changePageSize}
        stickyHeader
        emptyInTable
      />
    </div>
  );
}

/**
 * Nhận hàng của một kho (docs 03): phiếu theo Đơn sản xuất và phiếu hàng hoàn đang nhận ở kho trên URL. NV kho kiểm
 * đếm / quét thùng / xác nhận ngay trong tab; tra cứu nhiều kho vẫn ở nhóm Nhập kho.
 */
export function ReceivingList() {
  return (
    <PermissionBoundary permissions={[GOODS_RECEIPT_PERMISSIONS.viewPage]} variant="list">
      <ReceivingListContent />
    </PermissionBoundary>
  );
}
