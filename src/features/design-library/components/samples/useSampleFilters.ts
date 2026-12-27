"use client";

import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import {
  DESIGN_LIBRARY_STATUSES,
  SAMPLE_FAMILIES,
  SAMPLE_LAYOUTS,
  SAMPLE_STORAGE_KEYS,
} from "@/constants";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useServerList } from "@/hooks/use-server-list";
import { toLocalIsoDate } from "@/lib/format/date";
import { textIncludes } from "@/lib/text-match";

import { within } from "@/features/design-library/selectors";

import type { DesignLibraryStatus, SampleFamily, SampleLayout } from "@/constants";
import type { LibrarySampleListParams } from "@/features/design-library/api-samples";
import type { LibrarySample } from "@/features/design-library/types";

/** Khoá BE sắp xếp được (`DesignLibrarySampleController`), cũng là khoá cột của bảng. */
const SORTABLE = new Set([
  "name",
  "status",
  "layout",
  "cupPlace",
  "bowlPlace",
  "boxPlace",
  "bagPlace",
  "lastModifiedAt",
]);

const COLUMN_PARSERS = {
  layout: parseAsStringLiteral(SAMPLE_LAYOUTS),
  family: parseAsStringLiteral(SAMPLE_FAMILIES),
  name: parseAsString.withDefault(""),
  changedFrom: parseAsString.withDefault(""),
  changedTo: parseAsString.withDefault(""),
};
type ColumnValues = {
  layout: SampleLayout | null;
  family: SampleFamily | null;
  name: string;
  changedFrom: string;
  changedTo: string;
};

/**
 * Bộ lọc của tab Mẫu trên URL. BE có tham số cho trạng thái, kiểu bố cục, loại sản phẩm và một `q` theo tên (lọc cột Tên
 * dùng `q` khi ô tìm chính trống); khoảng ngày thì không → lọc trong trang đang xem, chú thích bảng nói rõ.
 */
export function useSampleFilters() {
  const list = useServerList<DesignLibraryStatus>(
    SAMPLE_STORAGE_KEYS.config,
    DESIGN_LIBRARY_STATUSES,
  );
  const { filters } = list;
  const [columns, setColumns] = useQueryStates(COLUMN_PARSERS);
  const { layout, family, changedFrom, changedTo } = columns;
  const status = filters.status[0];
  const name = useDebouncedValue(columns.name, 300).trim();
  const mainQuery = filters.debouncedQ.trim();
  const [sortKey = "", sortDirection] = filters.sort.split(",");
  const sort = {
    key: SORTABLE.has(sortKey) ? sortKey : null,
    direction: sortDirection === "asc" ? ("asc" as const) : ("desc" as const),
  };
  const params: LibrarySampleListParams = {
    page: list.apiPage,
    size: list.pageSize,
    q: mainQuery || name || undefined,
    status,
    layout: layout ?? undefined,
    family: family ?? undefined,
    sort: sort.key ? `${sort.key},${sort.direction}` : undefined,
  };
  const hasRange = Boolean(changedFrom || changedTo);

  return {
    list,
    filters,
    columns,
    set: (values: Partial<ColumnValues>) => {
      void setColumns(
        Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value || null])),
      );
      void filters.setPage(1);
    },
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
    hasFilters: list.hasBaseFilters || hasRange || Boolean(layout || family || columns.name.trim()),
    hasRange,
    rowFilter: {
      active: hasRange || Boolean(mainQuery && name),
      match: (row: LibrarySample) =>
        textIncludes(row.name, name) &&
        within(toLocalIsoDate(row.lastModifiedAt), changedFrom || null, changedTo || null),
    },
    clear: () => {
      filters.reset();
      void setColumns(null);
    },
  };
}

export type SampleFilters = ReturnType<typeof useSampleFilters>;
