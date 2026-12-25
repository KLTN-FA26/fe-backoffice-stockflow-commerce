"use client";

import { TAXONOMY_BRAND_COLUMNS, UI_LABELS } from "@/constants";

import { CELL, codeCell } from "@/components/shared/column-helpers";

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

const activeCell = <T extends { active: boolean }>(key: string) =>
  ({ key, header: F.active, cell: (row: T) => <ActiveDot active={row.active} /> }) as ColumnDef<T>;

/** Cột bảng thương hiệu — đúng field `BrandResponse`; bấm mã để xem / sửa. */
export function buildBrandColumns(onOpen: (row: Brand) => void): ColumnDef<Brand>[] {
  return [
    codeCell<Brand>(B.CODE, F.code, (row) => row.code, { onClick: onOpen }),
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
    activeCell<Brand>(B.ACTIVE),
    {
      key: B.SLUG,
      header: F.slug,
      cell: (row) => <span className={CELL.ref}>{row.slug}</span>,
    },
  ];
}
