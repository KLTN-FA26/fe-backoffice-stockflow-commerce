"use client";

import { parseAsString, useQueryState } from "nuqs";

import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";
import { SETTINGS_TABLE } from "@/constants/settings-table";

import { useSettingsPaging } from "@/hooks/use-settings-paging";

import { Button } from "@/components/ui/button";

import { DataTable } from "./DataTable";
import { EmptyState } from "./EmptyState";
import { selectSettingsRows } from "./settings-table-selectors";
import { SettingsTableTools } from "./SettingsTableTools";

import type { ColumnDef } from "./DataTable";

interface SettingsPage<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

/** Controlled pagination on URL; callers supply either a server page or a small unpaged settings list. */
interface SettingsTableProps<T> {
  rows: T[];
  columns: ColumnDef<T>[];
  rowKey: (row: T) => string;
  caption: string;
  pageKey: string;
  page?: SettingsPage<T>;
}

export function SettingsTable<T>({
  rows,
  columns,
  rowKey,
  caption,
  pageKey,
  page: serverPage,
}: SettingsTableProps<T>) {
  const paging = useSettingsPaging(pageKey);
  const [search, setSearch] = useQueryState(
    SETTINGS_TABLE.searchKey(pageKey),
    parseAsString.withDefault(""),
  );
  const [sort, setSort] = useQueryState(
    SETTINGS_TABLE.sortKey(pageKey),
    parseAsString.withDefault(""),
  );
  const options = columns
    .filter((c) => c.key !== SETTINGS_TABLE.actionsColumn)
    .map((c) => ({ value: c.key, label: c.header }));
  const defaults = options.map((o) => o.value);
  const configured = defaults.filter((key) => paging.columns.includes(key));
  const selected = configured.length
    ? defaults.filter((key, i) => i === 0 || configured.includes(key))
    : defaults;
  const visible = columns.filter(
    (c) => c.key === SETTINGS_TABLE.actionsColumn || selected.includes(c.key),
  );
  const filtered = serverPage ? rows : selectSettingsRows(rows, columns, search, sort);
  const total = serverPage?.totalElements ?? filtered.length;
  const size = serverPage?.size ?? paging.size;
  const pages = Math.ceil(total / size);
  const index = Math.min(paging.page, Math.max(0, pages - 1));
  const reset = () => {
    void setSearch("");
    void setSort("");
    paging.goTo(0);
    paging.setColumns([]);
  };
  return (
    <div className="space-y-(--space-sm)">
      {(!serverPage || options.length >= SETTINGS_TABLE.columnControlsMin) && (
        <SettingsTableTools
          caption={caption}
          options={options}
          selected={selected}
          search={serverPage ? undefined : search}
          sort={sort}
          onSearch={
            serverPage
              ? undefined
              : (s) => {
                  void setSearch(s);
                  paging.goTo(0);
                }
          }
          onColumns={paging.setColumns}
          onSortClear={() => void setSort("")}
          reset={reset}
        />
      )}
      <DataTable
        data={serverPage ? rows : filtered.slice(index * size, (index + 1) * size)}
        columns={visible.map((c) => ({
          ...c,
          sortable: !serverPage && c.key !== SETTINGS_TABLE.actionsColumn,
        }))}
        rowKey={rowKey}
        caption={caption}
        stickyHeader
        emptyState={
          <EmptyState
            title={search ? L.noResults : L.empty}
            action={
              search ? (
                <Button variant="outline" onClick={reset}>
                  {L.reset}
                </Button>
              ) : undefined
            }
            className="rounded-none border-0 bg-transparent whitespace-normal"
          />
        }
        serverSorting={{
          key: sort.replace(/^-/, "") || null,
          direction: sort.startsWith("-") ? "desc" : "asc",
          onChange: (key, direction) => {
            void setSort(direction === "desc" ? `-${key}` : key);
            paging.goTo(0);
          },
        }}
        serverPagination={{
          page: index,
          size,
          totalElements: total,
          totalPages: pages,
          hasNext: index + 1 < pages,
          hasPrevious: index > 0,
          onPageChange: paging.goTo,
          onPageSizeChange: paging.setSize,
        }}
      />
    </div>
  );
}
