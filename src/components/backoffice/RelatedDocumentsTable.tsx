"use client";

import { useState } from "react";
import Link from "next/link";
import { parseAsInteger, useQueryState } from "nuqs";

import { PAGE_SIZE } from "@/constants";

import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { PanelLink, QueryPanel } from "@/components/shared/QueryPanel";
import { Skeleton } from "@/components/shared/Skeleton";

import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { PaginatedResponse } from "@/lib/api/query-factory";
import type { ColumnDef } from "@/components/shared/DataTable";

/** EmptyState bỏ khung khi nằm trong thân bảng (backoffice-erp-ui A7). */
const IN_TABLE_EMPTY = "rounded-none border-0 bg-transparent py-10 whitespace-normal";

export interface RelatedDocumentsCopy {
  /** Danh từ đếm: "báo giá", "hợp đồng"… */
  noun: string;
  empty: string;
  /** Câu thứ hai của bảng rỗng; bảng có `title` chỉ nói một dòng nên không cần. */
  emptyHint?: string;
  /** Chữ link mở danh sách đầy đủ (đã lọc) — chỉ khi có `listHref`. */
  openList?: string;
  loadError: string;
  retry: string;
  total: (count: number, noun: string) => string;
}

/**
 * Bảng chứng từ liên quan của một đối tượng, đặt thẳng trong tab (backoffice-erp-ui B12, B14, B16): khung bảng tự có,
 * không bọc thêm thẻ; phân trang server; trên bảng là số chứng từ và (tuỳ chọn) lối mở danh sách đầy đủ đã lọc. Chỉ
 * đọc: mỗi dòng mở trang của chính nó qua cột của feature. `query.data === null` (endpoint chưa có) đọc như rỗng.
 */
export function RelatedDocumentsTable<T>({
  title,
  query,
  columns,
  rowKey,
  copy,
  icon,
  listHref,
  actions,
  onPageChange,
  onPageSizeChange,
}: {
  /**
   * The table's name, for a tab that holds several of them: each is then a titled block, and one with no document is a
   * single line instead of an empty table.
   */
  title?: string;
  query: UseQueryResult<PaginatedResponse<T> | null>;
  columns: ColumnDef<T>[];
  rowKey: (row: T) => string;
  copy: RelatedDocumentsCopy;
  icon?: ReactNode;
  listHref?: string;
  /** Further ways out beside the list's, on the title bar (with `title` only). */
  actions?: ReactNode;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  const page = query.data ?? EMPTY_PAGE;
  const listLink = listHref && copy.openList ? { href: listHref, label: copy.openList } : null;
  // Sorting happens here, on the rows of this page: offered only while they are all the rows there are.
  const shownColumns =
    page.totalPages > 1 ? columns.map((column) => ({ ...column, sortable: false })) : columns;
  const table = (
    <DataTable
      data={page.items as T[]}
      columns={shownColumns}
      rowKey={rowKey}
      label={title}
      serverPagination={{ ...page, onPageChange, onPageSizeChange }}
      emptyState={
        <EmptyState
          className={IN_TABLE_EMPTY}
          icon={icon}
          title={copy.empty}
          description={copy.emptyHint}
        />
      }
    />
  );
  if (title !== undefined)
    return (
      <QueryPanel
        title={title}
        count={query.data === undefined ? undefined : page.totalElements}
        actions={
          (actions || listLink) && (
            <>
              {actions}
              {listLink && <PanelLink href={listLink.href}>{listLink.label}</PanelLink>}
            </>
          )
        }
        query={query}
        failed={copy.loadError}
        empty={page.totalElements === 0 && copy.empty}
      >
        {table}
      </QueryPanel>
    );
  if (query.isError)
    return (
      <p role="alert" className="text-danger text-[0.8125rem]">
        {copy.loadError}{" "}
        <button type="button" className="underline" onClick={() => void query.refetch()}>
          {copy.retry}
        </button>
      </p>
    );
  if (query.isPending) return <Skeleton className="h-40" />;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[0.8125rem]">
        <span className="text-ink-secondary tabular-nums">
          {copy.total(page.totalElements, copy.noun)}
        </span>
        {listLink && (
          <Link href={listLink.href} className="text-accent-text font-medium hover:underline">
            {listLink.label}
          </Link>
        )}
      </div>
      {table}
    </div>
  );
}

const EMPTY_PAGE: PaginatedResponse<never> = {
  items: [],
  page: 0,
  size: PAGE_SIZE.sm,
  totalElements: 0,
  totalPages: 0,
  hasNext: false,
  hasPrevious: false,
};

/** Trang của bảng trên URL (`?<key>=`, đánh số từ 1), cỡ trang là lựa chọn tạm trong phiên. */
export function useRelatedPaging(key: string) {
  const [page, setPage] = useQueryState(key, parseAsInteger.withDefault(1));
  const [size, setSize] = useState<number>(PAGE_SIZE.sm);
  return {
    page: Math.max(0, page - 1),
    size,
    onPageChange: (zeroBased: number) => void setPage(zeroBased > 0 ? zeroBased + 1 : null),
    onPageSizeChange: (next: number) => {
      setSize(next);
      void setPage(null);
    },
  };
}
