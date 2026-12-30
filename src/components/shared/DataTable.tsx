"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { cn } from "cn";
import { ROW_HIGHLIGHT_CLASS } from "@/constants";
import {
  TableHeader,
  TableBody,
  TableFooter,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CELL, EMPTY_CELL, EmptyCell } from "@/components/shared/column-helpers";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { ChevronUp, ChevronDown, ChevronsUpDown } from "lucide-react";
import type { ReactNode } from "react";
import type { RowHighlightPhase } from "@/constants";

/** Chiều cao tối thiểu vùng cuộn (rem → px lúc chạy) khi màn quá thấp. */
const MIN_SCROLL_REM = 15;
/** Bảng nằm dưới màn đầu: dành phần này cho thanh tiêu đề / topbar khi cuộn tới bảng. */
const BELOW_FOLD_RESERVE_REM = 6;

/**
 * `stickyHeader`: vùng cuộn cao vừa đủ để cả bảng lẫn chân (phân trang) nằm trong màn — đo khoảng từ
 * đầu bảng tới đáy vùng nội dung (`<main>` cuộn được, hoặc cửa sổ), trừ chân bảng và padding đáy. Bảng
 * nằm thấp (trang chi tiết) thì lấy gần trọn màn để khi cuộn tới vẫn thấy chân. Đo lại khi đổi cỡ.
 * Gán thẳng `style.maxHeight` (không qua state) — số đo theo màn, không phải giá trị cứng.
 */
function useFitScrollArea(enabled: boolean) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!enabled || !el) return;
    const parent = el.closest("main");
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const compute = () => {
      const footer = footerRef.current?.offsetHeight ?? 0;
      const top = parent ? parent.getBoundingClientRect().top : 0;
      const height = parent ? parent.clientHeight : window.innerHeight;
      const padBottom = parent ? parseFloat(getComputedStyle(parent).paddingBottom) || 0 : 0;
      // Vị trí đầu bảng trong nội dung của khung cuộn, không phụ thuộc đang cuộn tới đâu.
      const offset = el.getBoundingClientRect().top - top + (parent?.scrollTop ?? 0);
      let available = height - offset - footer - padBottom - 2;
      if (available < MIN_SCROLL_REM * rem * 1.5) {
        available = height - footer - padBottom - BELOW_FOLD_RESERVE_REM * rem;
      }
      el.style.maxHeight = `${Math.max(MIN_SCROLL_REM * rem, Math.floor(available))}px`;
    };
    compute();
    const observer = new ResizeObserver(compute);
    if (parent) observer.observe(parent);
    if (parent?.firstElementChild) observer.observe(parent.firstElementChild);
    window.addEventListener("resize", compute);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", compute);
    };
  }, [enabled]);
  return { scrollRef, footerRef };
}

/* -------------------------------------------------------------------------- */
/*  Column config                                                            */
/* -------------------------------------------------------------------------- */

export interface ColumnDef<T> {
  key: string;
  header: string;
  /**
   * Render cell content. Return ReactNode. Bare text in a left-aligned column takes the shared look (`CELL`): the first
   * column names the row (500, primary), the others are secondary text. Numbers are the column's to style (`CELL.number`).
   */
  cell: (row: T) => ReactNode;
  /** Enable sorting by this column. */
  sortable?: boolean;
  /** Custom sort comparator. Default: localeCompare / numeric compare. */
  compare?: (a: T, b: T) => number;
  /** Align right for numbers. */
  align?: "left" | "right" | "center";
  /** Fixed width class. */
  className?: string;
  /** Header extra class */
  headerClassName?: string;
  /**
   * The header may wrap instead of staying on one line: a long header over short figures ("Còn trống nếu duyệt hết"
   * over "82,96") no longer sets the column's width. Words stay whole; a width class on the column narrows it further.
   */
  wrapHeader?: boolean;
  searchable?: boolean;
  headerSearch?: ReactNode;
  headerFilter?: ReactNode;
  hasHeaderFilter?: boolean;
  /**
   * Ghim cột vào mép phải khung cuộn ngang (cột thao tác): nút chính của dòng luôn thấy được ở 1366px dù bảng
   * rộng hơn màn hình (BO-UX-10, BO-UX-38). `left`: ghim cột đầu (mã / tên của dòng) khi cuộn ngang (bảng tiền, K1);
   * bảng có cột chọn (`selectable`) thì không ghim trái — ô tick đã đứng ở mép trái.
   */
  sticky?: "left" | "right";
  /**
   * One cell over several rows (a customer beside all of the customer's lines): how many rows the cell of this row covers,
   * 0 on a row an earlier cell already covers. Only with `allRows` and rows that come grouped: a page or a sort would
   * cut a group in two.
   */
  rowSpan?: (row: T) => number;
}

/**
 * Cột "Thao tác" (key `actions` hoặc tiêu đề "Thao tác") luôn ghim mép phải (backoffice-erp-ui A6): bảng dài phải cuộn
 * ngang vẫn thấy nút "⋯" của dòng, không cần khai `sticky` từng bảng. Tiêu đề và nút "⋯" canh giữa cột.
 */
function isStickyRight<T>(col: ColumnDef<T>): boolean {
  return col.sticky === "right" || col.key === "actions" || col.header === "Thao tác";
}

function cellContent<T>(col: ColumnDef<T>, row: T, first: boolean): ReactNode {
  const content = col.cell(row);
  if (typeof content !== "string" || col.align === "right") return content;
  if (content === EMPTY_CELL) return <EmptyCell />;
  return <span className={first ? CELL.name : CELL.text}>{content}</span>;
}

/** Below 1536 px every table takes the side padding of `dense`: most lists then fit from 1366 px up, with real names in them. */
const NARROW_PAD = "max-2xl:px-2.5";

/** Cột ghim phải: nền đặc (không lộ chữ cột cuộn dưới nó) + vạch đổ bóng trái báo còn nội dung phía sau. */
const STICKY_RIGHT =
  "sticky right-0 shadow-[inset_1px_0_0_var(--table-line),-6px_0_8px_-6px_rgb(0_0_0/0.12)]";

/** Cột ghim trái: vạch đổ bóng phải, cùng kiểu cột ghim phải. */
const STICKY_LEFT =
  "sticky left-0 shadow-[inset_-1px_0_0_var(--table-line),6px_0_8px_-6px_rgb(0_0_0/0.12)]";

/**
 * Nền đặc của ô ghim trong thân bảng: theo đúng nền của dòng (`TableRow`: hover, đang chọn, có menu mở → `bg-subtle`),
 * nếu không ô ghim đứng trắng giữa một dòng đang sáng. Token nên dark mode tự theo.
 */
const STICKY_RIGHT_BODY_BG =
  "bg-bg-surface transition-colors group-hover/row:bg-bg-subtle group-has-aria-expanded/row:bg-bg-subtle group-data-[state=selected]/row:bg-bg-subtle group-data-[row-highlight=on]/row:bg-warning/10";

/* -------------------------------------------------------------------------- */
/*  DataTable                                                                */
/* -------------------------------------------------------------------------- */

interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T>[];
  /** Unique row key extractor. */
  rowKey: (row: T) => string;
  /** Câu đếm ở chân bảng ("12 thay đổi"). Tên bảng thì dùng `label` — tiêu đề phía trên đã ghi, chân bảng không lặp lại. */
  caption?: string;
  /** Tên truy cập của bảng khi không có `caption`; không hiện lên màn hình. */
  label?: string;
  /** Row "cần chú ý": gắn `data-flagged` (không đổi giao diện — viền trái đã bỏ, xem data-table-mode-a). */
  flagRow?: (row: T) => boolean;
  /**
   * Dòng đang được làm nổi (`useRowHighlight`): `on` = tô nền cảnh báo nhạt + vạch trái, `fading` = đang mờ dần.
   * Gắn `data-row-highlight` để hook cuộn tới dòng đầu tiên nổi.
   */
  rowHighlight?: (row: T) => RowHighlightPhase | undefined;
  /** Click handler on row. */
  onRowClick?: (row: T) => void;
  /** Enable bulk-select checkbox column. */
  selectable?: boolean;
  selectedKeys?: Set<string>;
  onSelectionChange?: (keys: Set<string>) => void;
  /** Dòng được tick hay không (mặc định mọi dòng) — dòng không được thì ô tick bị khoá, "Chọn tất cả" bỏ qua. */
  canSelectRow?: (row: T) => boolean;
  /** Page size. Default 10. */
  pageSize?: number;
  pageSizeOptions?: readonly number[];
  serverPagination?: {
    /** Zero-based, matching the shared/backend PageResponse contract. */
    page: number;
    size: number;
    totalElements: number;
    totalPages: number;
    hasNext: boolean;
    hasPrevious: boolean;
    onPageChange: (page: number) => void;
    onPageSizeChange: (size: number) => void;
  };
  serverSorting?: {
    key: string | null;
    direction: SortDir;
    onChange: (key: string, direction: SortDir) => void;
  };
  className?: string;
  /**
   * Header luôn dính đầu bảng: thân bảng cuộn trong khung cao tối đa gần bằng màn hình, kể cả khi
   * ≤ 10 dòng (mặc định chỉ cuộn nội bộ khi > 10 dòng).
   */
  stickyHeader?: boolean;
  /**
   * Every row at once in the page's own flow: no pages and no scrolling inside the frame. For the lines of one document (a
   * quote, a contract, an invoice), which are read through and summed right below them. A list keeps `stickyHeader`.
   */
  allRows?: boolean;
  /**
   * Bảng đứng cạnh một thẻ bên phải (cột hẹp, vd các đợt thanh toán của đơn): ô sát hơn (10px thay vì 14px mỗi bên) để
   * đủ chỗ cho mọi cột — cột nằm ngoài khung bị cắt cụt là lỗi, không phải để cuộn (WF4 UX R8).
   */
  dense?: boolean;
  /** Nội dung khi không có dòng (vd EmptyState "lọc không ra") — giữ header để còn chỉnh lọc trong cột. */
  emptyState?: ReactNode;
  /**
   * One summary row under the rows, each figure under its own column (by column key); the first column names the row.
   * Only for a table that shows every row it has: under a paged table the sum of the whole list reads as the page's.
   */
  totals?: Partial<Record<string, ReactNode>>;
  /**
   * Column widths come from the header cells' `headerClassName` alone (`table-layout: fixed`), whatever the rows hold:
   * two tables stacked on one page then line their columns up exactly.
   */
  fixedLayout?: boolean;
}

type SortDir = "asc" | "desc";

export function DataTable<T>({
  data,
  columns,
  rowKey,
  caption,
  label,
  flagRow,
  rowHighlight,
  onRowClick,
  selectable = false,
  selectedKeys,
  onSelectionChange,
  canSelectRow = () => true,
  pageSize = 10,
  pageSizeOptions = [10, 15, 20, 50],
  serverPagination,
  serverSorting,
  className,
  stickyHeader = false,
  allRows = false,
  dense = false,
  fixedLayout = false,
  emptyState,
  totals,
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const { scrollRef, footerRef } = useFitScrollArea(stickyHeader);
  const [page, setPage] = useState(0);
  const [currentPageSize, setCurrentPageSize] = useState(pageSize);

  // Sort
  const activeSortKey = serverSorting ? serverSorting.key : sortKey;
  const activeSortDir = serverSorting ? serverSorting.direction : sortDir;
  const sorted = useMemo(() => {
    if (serverSorting || !activeSortKey) return data;
    const col = columns.find((c) => c.key === activeSortKey);
    if (!col?.sortable) return data;
    const arr = [...data];
    if (col.compare) {
      arr.sort((a, b) => (activeSortDir === "asc" ? col.compare!(a, b) : col.compare!(b, a)));
    }
    return arr;
  }, [data, columns, activeSortKey, activeSortDir, serverSorting]);

  // Paginate
  const clientPageSize = allRows ? Math.max(sorted.length, 1) : currentPageSize;
  const effectivePageSize = serverPagination?.size ?? clientPageSize;
  const totalPages = serverPagination
    ? serverPagination.totalPages
    : Math.max(1, Math.ceil(sorted.length / clientPageSize));
  const safePage = serverPagination
    ? Math.max(0, serverPagination.page)
    : Math.min(page, totalPages - 1);
  const pageData = serverPagination
    ? sorted
    : sorted.slice(safePage * clientPageSize, (safePage + 1) * clientPageSize);
  const shouldScroll = !allRows && pageData.length > 10;
  // The page size shown is always one of the choices (a caller's own size, e.g. "every row", was a blank select), and
  // the choice is offered only while it can change something: rows that fit the smallest page need no "Dòng/trang".
  const sizeChoices = [...new Set([...pageSizeOptions, effectivePageSize])].sort((a, b) => a - b);
  const rowCount = serverPagination ? serverPagination.totalElements : sorted.length;
  const showPageSize = !allRows && (totalPages > 1 || rowCount > (sizeChoices[0] ?? 0));

  const handleSort = (key: string) => {
    if (serverSorting) {
      serverSorting.onChange(
        key,
        serverSorting.key === key && serverSorting.direction === "asc" ? "desc" : "asc",
      );
    } else if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const handlePageSizeChange = (value: string) => {
    const nextPageSize = Number(value);
    if (serverPagination) {
      serverPagination.onPageSizeChange(nextPageSize);
      return;
    }
    setCurrentPageSize(nextPageSize);
    setPage(0);
  };

  const handlePageChange = (nextPage: number) => {
    if (serverPagination) {
      serverPagination.onPageChange(nextPage);
      return;
    }
    setPage(nextPage);
  };

  // Selection helpers
  const selectableRows = pageData.filter(canSelectRow);
  const allSelected =
    selectableRows.length > 0 && selectableRows.every((r) => selectedKeys?.has(rowKey(r)));
  const toggleAll = () => {
    if (!onSelectionChange || !selectedKeys) return;
    const next = new Set(selectedKeys);
    if (allSelected) {
      selectableRows.forEach((r) => next.delete(rowKey(r)));
    } else {
      selectableRows.forEach((r) => next.add(rowKey(r)));
    }
    onSelectionChange(next);
  };

  const toggleOne = (key: string) => {
    if (!onSelectionChange || !selectedKeys) return;
    const next = new Set(selectedKeys);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onSelectionChange(next);
  };

  return (
    <div
      data-slot="data-table"
      className={cn(
        "border-border-default bg-bg-surface overflow-hidden rounded-(--section-radius) border shadow-(--card-shadow)",
        className,
      )}
    >
      {/* Khung cuộn tự viết thay cho wrapper `overflow-x-auto` của <Table> shadcn: wrapper đó
          là khung cuộn gần nhất nên header `sticky` dính vào nó (không cuộn dọc) và trôi mất */}
      <div
        ref={scrollRef}
        className={cn(
          // Thanh cuộn ngang luôn thấy được (mảnh, bo tròn): macOS ẩn thanh cuộn hệ thống nên cột nằm ngoài khung trông như
          // bị cắt cụt, không ai biết còn cột để cuộn tới (WF4 UX R8). Không đặt `scrollbar-width` — Chrome sẽ bỏ qua style webkit.
          "[&::-webkit-scrollbar-thumb]:bg-border-strong relative w-full overflow-x-auto [&::-webkit-scrollbar]:block [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-button]:hidden [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent",
          // `stickyHeader`: chiều cao đo theo màn (`useFitScrollArea`) để chân bảng luôn thấy được
          stickyHeader
            ? "max-h-[calc(100svh-12rem)] overflow-y-auto"
            : shouldScroll && "max-h-[520px] overflow-y-auto",
        )}
      >
        <table
          data-slot="table"
          aria-label={label ?? caption}
          className={cn("w-full caption-top text-sm", fixedLayout && "table-fixed")}
        >
          <TableHeader
            className={cn(
              (stickyHeader || shouldScroll) &&
                "sticky top-0 z-10 shadow-[inset_0_-1px_0_var(--table-line)]",
            )}
          >
            <TableRow className="bg-bg-subtle hover:bg-bg-subtle border-(--table-line)">
              {selectable && (
                <TableHead className="w-[34px]">
                  <Checkbox
                    checked={allSelected}
                    disabled={selectableRows.length === 0}
                    onCheckedChange={toggleAll}
                    aria-label="Chọn tất cả"
                  />
                </TableHead>
              )}
              {columns.map((col) => (
                <TableHead
                  key={col.key}
                  className={cn(
                    "text-ink-primary text-xs font-semibold",
                    col.align === "right" && "text-right",
                    dense ? "px-2.5" : NARROW_PAD,
                    isStickyRight(col) && `${STICKY_RIGHT} bg-bg-subtle text-center`,
                    col.sticky === "left" && !selectable && `${STICKY_LEFT} bg-bg-subtle`,
                    col.headerClassName,
                    col.wrapHeader && "py-1.5 leading-tight whitespace-normal",
                  )}
                >
                  <div
                    className={cn(
                      "flex items-center gap-1.5",
                      col.align === "right" && "justify-end",
                      (col.align === "center" || isStickyRight(col)) && "justify-center",
                    )}
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      disabled={!col.sortable}
                      onClick={() => col.sortable && handleSort(col.key)}
                      className={cn(
                        "text-ink-primary h-auto min-w-0 justify-start gap-1 rounded-none bg-transparent p-0 text-left text-xs font-semibold hover:bg-transparent",
                        col.sortable && "hover:text-ink-primary cursor-pointer select-none",
                        !col.sortable && "cursor-default opacity-100 disabled:opacity-100",
                        col.wrapHeader && "h-auto shrink whitespace-normal",
                        col.wrapHeader && col.align === "right" && "text-right",
                      )}
                    >
                      <span className={col.wrapHeader ? "break-normal" : "truncate"}>
                        {col.header}
                      </span>
                      {col.sortable && (
                        <span className="text-ink-tertiary shrink-0">
                          {activeSortKey === col.key ? (
                            activeSortDir === "asc" ? (
                              <ChevronUp className="size-3" />
                            ) : (
                              <ChevronDown className="size-3" />
                            )
                          ) : (
                            <ChevronsUpDown className="size-3 opacity-40" />
                          )}
                        </span>
                      )}
                    </Button>
                    {col.headerFilter}
                  </div>
                  {col.headerSearch && <div className="mt-1.5 w-full">{col.headerSearch}</div>}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageData.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length + (selectable ? 1 : 0)}
                  className={cn("text-ink-tertiary text-center", !emptyState && "py-8")}
                >
                  {emptyState ?? "Không có dữ liệu"}
                </TableCell>
              </TableRow>
            ) : (
              pageData.map((row) => {
                const key = rowKey(row);
                const isFlag = flagRow?.(row) ?? false;
                const highlight = rowHighlight?.(row);
                return (
                  <TableRow
                    key={key}
                    data-state={selectedKeys?.has(key) ? "selected" : undefined}
                    data-flagged={isFlag || undefined}
                    data-row-highlight={highlight}
                    onClick={() => onRowClick?.(row)}
                    className={cn(
                      "group/row border-(--table-line) transition-colors",
                      onRowClick && "cursor-pointer",
                      highlight && ROW_HIGHLIGHT_CLASS[highlight],
                    )}
                  >
                    {selectable && (
                      <TableCell className="w-[34px]">
                        <Checkbox
                          checked={selectedKeys?.has(key) ?? false}
                          disabled={!canSelectRow(row)}
                          onCheckedChange={() => toggleOne(key)}
                          aria-label={`Chọn ${key}`}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </TableCell>
                    )}
                    {columns.map((col, index) => {
                      const span = col.rowSpan?.(row);
                      if (span === 0) return null;
                      return (
                        <TableCell
                          key={col.key}
                          rowSpan={span}
                          className={cn(
                            "text-[0.8125rem]",
                            dense ? "px-2.5" : NARROW_PAD,
                            col.align === "right" && "text-right tabular-nums",
                            isStickyRight(col) &&
                              `${STICKY_RIGHT} ${STICKY_RIGHT_BODY_BG} text-center`,
                            col.sticky === "left" &&
                              !selectable &&
                              `${STICKY_LEFT} ${STICKY_RIGHT_BODY_BG}`,
                            col.className,
                          )}
                        >
                          {cellContent(col, row, index === 0)}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                );
              })
            )}
          </TableBody>
          {totals && pageData.length > 0 && (
            <TableFooter className="bg-bg-subtle border-(--table-line)">
              <TableRow className="hover:bg-bg-subtle border-(--table-line)">
                {selectable && <TableCell />}
                {columns.map((col, index) =>
                  index === 0 ? (
                    <th
                      key={col.key}
                      scope="row"
                      className={cn(
                        "text-ink-primary px-3.5 py-2.5 text-left text-[0.8125rem] font-semibold whitespace-nowrap",
                        dense ? "px-2.5" : NARROW_PAD,
                        col.sticky === "left" && !selectable && `${STICKY_LEFT} bg-bg-subtle`,
                      )}
                    >
                      {totals[col.key]}
                    </th>
                  ) : (
                    <TableCell
                      key={col.key}
                      className={cn(
                        "text-ink-primary py-2.5 text-[0.8125rem] font-semibold",
                        dense ? "px-2.5" : NARROW_PAD,
                        col.align === "right" && "text-right tabular-nums",
                        isStickyRight(col) && `${STICKY_RIGHT} bg-bg-subtle`,
                        col.className,
                      )}
                    >
                      {totals[col.key]}
                    </TableCell>
                  ),
                )}
              </TableRow>
            </TableFooter>
          )}
        </table>
      </div>

      {(caption || totalPages > 1) && (
        <div
          ref={footerRef}
          className="bg-bg-subtle text-ink-secondary flex flex-wrap items-center justify-between gap-3 border-t border-(--table-line) px-3.5 py-2 text-xs"
        >
          <div className="flex flex-wrap items-center gap-4">
            {showPageSize && (
              <div className="flex items-center gap-1.5">
                <span className="text-ink-tertiary">Dòng/trang</span>
                <Select value={String(effectivePageSize)} onValueChange={handlePageSizeChange}>
                  <SelectTrigger
                    size="sm"
                    aria-label="Dòng mỗi trang"
                    className="bg-bg-surface h-7 rounded-[var(--r-sm)] px-2 text-xs"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent align="start">
                    <SelectGroup>
                      <SelectLabel>Dòng/trang</SelectLabel>
                      {sizeChoices.map((option) => (
                        <SelectItem key={option} value={String(option)} className="text-xs">
                          {option}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            )}
            <span>
              {serverPagination
                ? serverPagination.totalElements === 0
                  ? "Hiển thị 0 / 0"
                  : `Hiển thị ${safePage * effectivePageSize + 1}–${safePage * effectivePageSize + pageData.length} / ${serverPagination.totalElements}`
                : totalPages > 1
                  ? `Hiển thị ${safePage * currentPageSize + 1}–${Math.min((safePage + 1) * currentPageSize, sorted.length)} / ${sorted.length}`
                  : (caption ?? `Hiển thị ${sorted.length} / ${sorted.length}`)}
            </span>
          </div>
          {totalPages > 1 && (
            <div className="flex gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={serverPagination ? !serverPagination.hasPrevious : safePage === 0}
                onClick={() => handlePageChange(safePage - 1)}
                className="border-border-default bg-bg-surface text-ink-secondary hover:bg-bg-muted hover:text-ink-primary rounded-[var(--r-sm)] disabled:opacity-40"
                aria-label="Trước"
              >
                ‹
              </Button>
              {getPaginationItems(totalPages, safePage).map((item) =>
                typeof item === "number" ? (
                  <Button
                    key={item}
                    type="button"
                    // Biến thể outline phủ nền riêng ở dark mode, che mất nền trang đang xem → trang đó dùng default
                    variant={item === safePage ? "default" : "outline"}
                    size="icon-sm"
                    aria-current={item === safePage ? "true" : undefined}
                    aria-label={`Trang ${item + 1}`}
                    onClick={() => handlePageChange(item)}
                    className={cn(
                      "min-w-7 rounded-[var(--r-sm)] border text-xs",
                      item === safePage
                        ? "border-brand bg-brand text-ink-inverse hover:bg-brand hover:text-ink-inverse font-medium"
                        : "border-border-default bg-bg-surface text-ink-secondary hover:bg-bg-muted hover:text-ink-primary",
                    )}
                  >
                    {item + 1}
                  </Button>
                ) : (
                  <span
                    key={item}
                    aria-hidden="true"
                    className="text-ink-tertiary inline-flex min-w-7 items-center justify-center"
                  >
                    …
                  </span>
                ),
              )}
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={serverPagination ? !serverPagination.hasNext : safePage >= totalPages - 1}
                onClick={() => handlePageChange(safePage + 1)}
                className="border-border-default bg-bg-surface text-ink-secondary hover:bg-bg-muted hover:text-ink-primary rounded-[var(--r-sm)] disabled:opacity-40"
                aria-label="Sau"
              >
                ›
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

type PaginationItem = number | "ellipsis-start" | "ellipsis-end";

/** Returns a bounded pager while retaining the first, current neighbourhood, and last page. */
export function getPaginationItems(totalPages: number, currentPage: number): PaginationItem[] {
  if (totalPages <= 7) return Array.from({ length: Math.max(0, totalPages) }, (_, index) => index);
  const safeCurrent = Math.min(Math.max(currentPage, 0), totalPages - 1);
  if (safeCurrent <= 3) return [0, 1, 2, 3, 4, "ellipsis-end", totalPages - 1];
  if (safeCurrent >= totalPages - 4) {
    return [
      0,
      "ellipsis-start",
      totalPages - 5,
      totalPages - 4,
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
    ];
  }
  return [
    0,
    "ellipsis-start",
    safeCurrent - 1,
    safeCurrent,
    safeCurrent + 1,
    "ellipsis-end",
    totalPages - 1,
  ];
}
