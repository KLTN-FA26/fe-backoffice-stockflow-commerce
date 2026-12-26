"use client";

import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";

import {
  DESIGN_LIBRARY_KINDS,
  DESIGN_LIBRARY_LIMITS,
  DESIGN_LIBRARY_STATUSES,
  DESIGN_LIBRARY_STORAGE_KEYS,
} from "@/constants";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useServerList } from "@/hooks/use-server-list";
import { useUrlTab } from "@/hooks/use-url-filters";
import { toLocalIsoDate } from "@/lib/format/date";
import { textIncludes } from "@/lib/text-match";

import type { DesignLibraryKind, DesignLibraryStatus } from "@/constants";
import type { LibraryItemListParams } from "@/features/design-library/api";
import type { LibraryRow } from "@/features/design-library/types";

/** Khoá BE sắp xếp được (`DesignLibraryItemController`), cũng là khoá cột của bảng. */
const SORTABLE = new Set(["name", "group", "colourCount", "status", "sortOrder", "lastModifiedAt"]);

const COLUMN_PARSERS = {
  groupId: parseAsString,
  colourCount: parseAsInteger,
  name: parseAsString.withDefault(""),
  orderFrom: parseAsString.withDefault(""),
  orderTo: parseAsString.withDefault(""),
  changedFrom: parseAsString.withDefault(""),
  changedTo: parseAsString.withDefault(""),
};
type ColumnValues = {
  groupId: string | null;
  colourCount: number | null;
  name: string;
  orderFrom: string;
  orderTo: string;
  changedFrom: string;
  changedTo: string;
};

const within = <T extends string | number>(value: T, from: T | null, to: T | null) =>
  (from === null || value >= from) && (to === null || value <= to);
const numberOf = (value: string) => (/^\d+$/.test(value) ? Number(value) : null);

/**
 * Bộ lọc của kho mẫu trên URL (state-persistence): tab `kind`, ô tìm, nhóm, số màu, trạng thái, sắp xếp, trang. BE có tham
 * số cho nhóm / số màu / trạng thái và một `q` theo tên; lọc cột Tên dùng `q` khi ô tìm chính trống. Khoảng thứ tự và
 * khoảng ngày BE không có tham số → lọc trong trang đang xem (chú thích bảng nói rõ).
 */
export function useLibraryFilters() {
  const [kind, setKindUrl] = useUrlTab("kind", DESIGN_LIBRARY_KINDS, "BACKGROUND");
  const list = useServerList<DesignLibraryStatus>(
    DESIGN_LIBRARY_STORAGE_KEYS.config,
    DESIGN_LIBRARY_STATUSES,
  );
  const { filters } = list;
  const [columns, setColumns] = useQueryStates(COLUMN_PARSERS);
  const status = filters.status[0];
  const name = useDebouncedValue(columns.name, 300).trim();
  const mainQuery = filters.debouncedQ.trim();
  const colourCount =
    columns.colourCount !== null &&
    columns.colourCount >= 1 &&
    columns.colourCount <= DESIGN_LIBRARY_LIMITS.maxColours[kind]
      ? columns.colourCount
      : null;

  const [sortKey = "", sortDirection] = filters.sort.split(",");
  const sort = {
    key: SORTABLE.has(sortKey) ? sortKey : null,
    direction: sortDirection === "asc" ? ("asc" as const) : ("desc" as const),
  };
  const params: LibraryItemListParams = {
    kind,
    page: list.apiPage,
    size: list.pageSize,
    q: mainQuery || name || undefined,
    groupId: columns.groupId ?? undefined,
    status,
    colourCount: colourCount ?? undefined,
    sort: sort.key ? `${sort.key},${sort.direction}` : undefined,
  };

  const { orderFrom, orderTo, changedFrom, changedTo } = columns;
  const hasRange = Boolean(orderFrom || orderTo || changedFrom || changedTo);
  const set = (values: Partial<ColumnValues>) => {
    void setColumns(
      Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value || null])),
    );
    void filters.setPage(1);
  };

  return {
    kind,
    /** Nhóm thuộc riêng từng loại → đổi tab thì bỏ lọc nhóm và về trang 1. */
    setKind: (next: DesignLibraryKind) => {
      void setKindUrl(next);
      set({ groupId: null });
    },
    list,
    filters,
    columns: { ...columns, colourCount },
    set,
    status,
    setStatus: (next: DesignLibraryStatus | null) => void filters.setStatus(next ? [next] : []),
    params,
    sorting: {
      ...sort,
      onChange: (key: string, direction: "asc" | "desc") => {
        if (!SORTABLE.has(key)) return;
        void filters.setSort(`${key},${direction}`);
        void filters.setPage(1);
      },
    },
    hasFilters:
      list.hasBaseFilters ||
      hasRange ||
      Boolean(columns.groupId || colourCount || columns.name.trim()),
    /** Đang lọc khoảng thứ tự / ngày: BE không có tham số nên chỉ áp cho trang đang xem. */
    hasRange,
    rowFilter: {
      // Lọc cột Tên chỉ cần so lại ở đây khi ô tìm chính đang giữ `q`
      active: hasRange || Boolean(mainQuery && name),
      match: (row: LibraryRow) =>
        textIncludes(row.name, name) &&
        within(row.sortOrder, numberOf(orderFrom), numberOf(orderTo)) &&
        within(toLocalIsoDate(row.lastModifiedAt), changedFrom || null, changedTo || null),
    },
    clear: () => {
      filters.reset();
      void setColumns(null);
    },
  };
}

export type LibraryFilters = ReturnType<typeof useLibraryFilters>;
