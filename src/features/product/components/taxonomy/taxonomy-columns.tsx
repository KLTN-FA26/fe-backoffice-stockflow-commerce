"use client";

import { Eye } from "lucide-react";

import { TAXONOMY_BRAND_COLUMNS, UI_LABELS } from "@/constants";

import { CELL } from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import { ActiveDot } from "../../active-status";
import { TaxonomyThumb } from "./TaxonomyThumb";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { Brand } from "../../taxonomy-schemas";

const B = TAXONOMY_BRAND_COLUMNS;
const L = UI_LABELS.taxonomy;
const F = L.field;

export const BRAND_COLUMN_LABELS: Record<string, string> = {
  [B.CODE]: F.code,
  [B.LOGO]: F.logo,
  [B.NAME]: F.name,
  [B.SLUG]: F.slug,
  [B.ACTIVE]: F.active,
};

/**
 * Cột thao tác (nút xem / sửa) — tiêu đề "Thao tác", luôn hiện: không nằm trong `*_COLUMN_LABELS`
 * nên không có trong "Ẩn hiện cột" (backoffice-erp-ui A6).
 */
export function actionsColumn<T>(
  getAction: (row: T) => { label: string; onOpen: () => void },
): ColumnDef<T> {
  return rowActionsColumn<T>((row) => {
    const { label, onOpen } = getAction(row);
    return {
      label: `Thao tác — ${label}`,
      actions: [{ label: "Xem chi tiết", icon: Eye, onSelect: onOpen }],
    };
  });
}

// Cùng style cột mã / tên / trạng thái / nút xem của bảng Sản phẩm (data-table-mode-a)
const codeCell = (code: string) => <span className={CELL.code}>{code}</span>;

const activeCell = <T extends { active: boolean }>(key: string) =>
  ({ key, header: F.active, cell: (row: T) => <ActiveDot active={row.active} /> }) as ColumnDef<T>;

/** Cột bảng thương hiệu — đúng field `BrandResponse`. */
export function buildBrandColumns(): ColumnDef<Brand>[] {
  return [
    { key: B.CODE, header: F.code, cell: (row) => codeCell(row.code) },
    {
      key: B.LOGO,
      header: F.logo,
      cell: (row) => <TaxonomyThumb url={row.logoUrl} name={row.name} />,
    },
    {
      key: B.NAME,
      header: F.name,
      cell: (row) => <span className={CELL.name}>{row.name}</span>,
    },
    {
      key: B.SLUG,
      header: F.slug,
      cell: (row) => <span className={CELL.ref}>{row.slug}</span>,
    },
    activeCell<Brand>(B.ACTIVE),
  ];
}
