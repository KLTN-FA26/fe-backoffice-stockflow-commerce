"use client";

import { DESIGN_QUOTE_REQUEST_LABELS as COPY } from "@/constants";

import { toLocalIsoDate } from "@/lib/format/date";
import { textIncludes } from "@/lib/text-match";

import {
  ColumnFilterButton,
  HeaderDateRangeFilter,
  HeaderOptionFilter,
} from "@/components/shared/ColumnHeaderFilter";

import { quoteRequestName } from "../lifecycle";

import { QUOTE_REQUEST_STATUS_OPTIONS } from "./copy";
import type { ProjectQuoteRequest } from "../types";
import type { ReactNode } from "react";
import type { QuoteRequestFilters } from "./useQuoteRequestFilters";

const inRange = (date: string, from: string, to: string) =>
  (!from || date >= from) && (!to || date <= to);

/**
 * Lọc trên header cột (backoffice-erp-ui §5) của hộp yêu cầu báo giá dự án:
 * - Trạng thái → `status` của BE (MỘT giá trị: chọn một; bỏ chọn = "Tất cả"), cùng khoá URL với bảng "Bộ lọc".
 * - Dự án, Khách hàng (gõ chữ), Giao mong muốn, Yêu cầu lúc (khoảng ngày) → BE không có tham số, nên chỉ lọc trang đang
 *   xem (`matchesQuoteRequestFilters`); chú thích bảng nói rõ phạm vi.
 */
export function quoteRequestHeaderFilters(
  filters: QuoteRequestFilters,
): Partial<Record<string, ReactNode>> {
  const f = filters.columnFilters;
  const set = filters.setColumnFilter;
  return {
    project: (
      <ColumnFilterButton
        label={COPY.projectFilter}
        value={f.qrName}
        placeholder={COPY.columnSearch(COPY.projectFilter)}
        onChange={(value) => set({ qrName: value })}
      />
    ),
    customer: (
      <ColumnFilterButton
        label="khách hàng"
        value={f.qrCustomer}
        placeholder="Tìm theo tên khách hàng…"
        onChange={(value) => set({ qrCustomer: value })}
      />
    ),
    delivery: (
      <HeaderDateRangeFilter
        label="ngày giao mong muốn"
        from={f.qrDeliveryFrom}
        to={f.qrDeliveryTo}
        onChange={({ from, to }) => set({ qrDeliveryFrom: from, qrDeliveryTo: to })}
      />
    ),
    requestedAt: (
      <HeaderDateRangeFilter
        label="ngày yêu cầu"
        quickKind="past"
        from={f.qrRequestedFrom}
        to={f.qrRequestedTo}
        onChange={({ from, to }) => set({ qrRequestedFrom: from, qrRequestedTo: to })}
      />
    ),
    status: (
      <HeaderOptionFilter
        label="trạng thái"
        value={filters.status ?? null}
        options={QUOTE_REQUEST_STATUS_OPTIONS}
        onChange={(value) =>
          filters.setStatus(
            QUOTE_REQUEST_STATUS_OPTIONS.find((o) => o.value === value)?.value ?? null,
          )
        }
        searchPlaceholder="Tìm trạng thái…"
        emptyLabel="Không có trạng thái"
      />
    ),
  };
}

const skusOf = (row: ProjectQuoteRequest) => row.lines.map((line) => line.customerSku);

/** Có lọc nào chỉ chạy ở FE (ô tìm hoặc lọc cột ngoài trạng thái). */
export function quoteRequestPageFilterActive(filters: QuoteRequestFilters): boolean {
  return Boolean(filters.q.trim() || Object.values(filters.columnFilters).some((v) => v.trim()));
}

/** Dòng khớp ô tìm + lọc cột (chỉ trang đang xem). */
export function matchesQuoteRequestFilters(
  row: ProjectQuoteRequest,
  filters: QuoteRequestFilters,
): boolean {
  const f = filters.columnFilters;
  const q = filters.q;
  return (
    (!q.trim() ||
      [quoteRequestName(row), row.customerName, ...skusOf(row)].some((t) => textIncludes(t, q))) &&
    textIncludes(quoteRequestName(row), f.qrName) &&
    textIncludes(row.customerName, f.qrCustomer) &&
    (!(f.qrDeliveryFrom || f.qrDeliveryTo) ||
      (row.desiredDeliveryDate != null &&
        inRange(row.desiredDeliveryDate.slice(0, 10), f.qrDeliveryFrom, f.qrDeliveryTo))) &&
    inRange(toLocalIsoDate(row.requestedAt), f.qrRequestedFrom, f.qrRequestedTo)
  );
}
