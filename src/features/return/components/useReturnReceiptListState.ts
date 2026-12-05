"use client";

import { parseAsArrayOf, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { GOODS_RECEIPT_PERMISSIONS } from "@/constants/permissions";
import { RETURN_STORAGE_KEYS } from "@/constants/returns";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePagedList } from "@/hooks/use-paged-list";
import { useCan } from "@/lib/auth/components/Can";

import { useReturnReceipts } from "../queries";

import {
  RETURN_RECEIPT_FILTER_STATUSES,
  RETURN_RECEIPT_LIST_COLUMNS,
  RETURN_RECEIPT_LOCKED,
} from "./receipt-columns";

import type { ReturnReceiptFilterStatus } from "./receipt-columns";

const NO_SORT = new Set<string>();
export const RETURN_RECEIPT_TABS = ["draft", "all"] as const;
const COLUMN_OPTIONS = { locked: RETURN_RECEIPT_LOCKED };
const statusParser = parseAsArrayOf(parseAsStringLiteral(RETURN_RECEIPT_FILTER_STATUSES));

/**
 * State danh sách phiếu nhập hàng hoàn: tab / tìm / trạng thái / trang trên URL (nuqs), cột + số dòng trong
 * localStorage (state-persistence). Tìm và trạng thái là tham số BE (`search`, `status`). Mở trang ở "Tất cả" (WF05, chủ
 * sở hữu chốt); "Đang nhận" là tab chọn thêm (`?tab=draft`).
 */
export function useReturnReceiptListState() {
  const canRead = useCan(GOODS_RECEIPT_PERMISSIONS.read);
  const paged = usePagedList(RETURN_STORAGE_KEYS.receiptsConfig, NO_SORT);
  const [tab, setTab] = useQueryState(
    "tab",
    parseAsStringLiteral(RETURN_RECEIPT_TABS).withDefault("all"),
  );
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const [status, setStatus] = useQueryState("status", statusParser.withDefault([]));
  const search = useDebouncedValue(q, 300).trim();
  // Tab "Đang nhận" là góc nhìn có sẵn (chỉ Nháp) — lọc trạng thái chỉ có nghĩa ở tab "Tất cả"
  const statuses = tab === "all" ? status : [];
  const columnState = useColumnVisibility(
    RETURN_STORAGE_KEYS.receiptsColumns,
    RETURN_RECEIPT_LIST_COLUMNS,
    COLUMN_OPTIONS,
  );
  const query = useReturnReceipts(
    {
      page: paged.apiPage,
      size: paged.pageSize,
      statuses: tab === "draft" ? ["DRAFT"] : statuses.length ? statuses : undefined,
      search: search || undefined,
    },
    { enabled: canRead },
  );
  const setStatuses = (next: readonly ReturnReceiptFilterStatus[]) => {
    void setStatus(next.length ? [...next] : null);
    paged.resetPage();
  };
  const clearFilters = () => {
    void setQ(null);
    setStatuses([]);
  };

  return {
    canRead,
    paged,
    query,
    tab,
    q,
    statuses,
    columnState,
    // Tab hoặc tìm / trạng thái — tab là góc nhìn có sẵn, không tính là bộ lọc
    hasFilters: !!search || statuses.length > 0,
    changeTab: (next: (typeof RETURN_RECEIPT_TABS)[number]) => {
      void setTab(next);
      // Lựa chọn trạng thái theo phạm vi tab — đổi tab thì bỏ
      void setStatus(null);
      paged.resetPage();
    },
    setSearch: (value: string) => {
      void setQ(value || null);
      paged.resetPage();
    },
    setStatuses,
    clearFilters,
    resetAll: () => {
      clearFilters();
      columnState.reset();
    },
  };
}
