"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { PRINT_METHOD_STATUS_LABELS } from "@/constants";
import { PLATE_PRICE_LABELS as L } from "@/constants/labels-plate-price";
import { PLATE_PRICE_COLUMNS as C, PLATE_PRICE_PAGES as PAGES } from "@/constants/plate-price";

import { formatDateTime } from "@/lib/format/date";

import { DetailSection } from "@/components/shared/DetailSection";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { SettingsTable } from "@/components/shared/SettingsTable";
import { StatusTag } from "@/components/shared/StatusTag";
import { CELL } from "@/components/shared/column-helpers";

import { platePriceRowActions } from "../lifecycle";
import {
  freeProductTypes,
  isPriced,
  moneyOrDash,
  platePriceName,
  platePriceRows,
} from "../selectors";
import { PlatePriceDialog } from "./PlatePriceDialog";
import { RemovePlatePriceDialog } from "./RemovePlatePriceDialog";

import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { PlatePriceList, PlatePriceRow, PricedRow } from "../types";

/** Every print method with its price per plate, and a line for each product type with a price of its own. */
export function PlatePriceTable({ list, canEdit }: { list: PlatePriceList; canEdit: boolean }) {
  // Row snapshots: the dialogs keep the version they opened on.
  const [editing, setEditing] = useState<{ row: PlatePriceRow; newType: boolean } | null>(null);
  const [removing, setRemoving] = useState<PricedRow | null>(null);
  const menu = (row: PlatePriceRow): RowAction[] =>
    platePriceRowActions(row, canEdit, freeProductTypes(list, row.methodCode).length > 0).map(
      (action) => {
        if (action === "remove")
          return {
            label: L.removePrice,
            icon: Trash2,
            danger: true,
            onSelect: () => isPriced(row) && setRemoving(row),
          };
        if (action === "addType")
          return {
            label: L.addTypePrice,
            icon: Plus,
            onSelect: () => setEditing({ row, newType: true }),
          };
        return {
          label: action === "set" ? L.setPrice : L.editPrice,
          icon: action === "set" ? Plus : Pencil,
          onSelect: () => setEditing({ row, newType: false }),
        };
      },
    );
  return (
    <DetailSection title={L.prices} bare>
      <SettingsTable
        rows={platePriceRows(list)}
        rowKey={(row) => row.key}
        caption={L.prices}
        pageKey={PAGES.prices}
        columns={[
          { key: C.method, header: L.method, cell: (row) => row.methodName },
          { key: C.productType, header: L.productType, cell: (row) => row.productTypeName },
          {
            key: C.unitPrice,
            header: L.unitPrice,
            align: "right",
            cell: (row) => (
              <span className="inline-flex items-center justify-end gap-2">
                {!row.active && row.productTypeId === null && (
                  <StatusTag tone="neutral">{PRINT_METHOD_STATUS_LABELS.INACTIVE}</StatusTag>
                )}
                {row.waitingSets > 0 && (
                  <StatusTag tone="warning">{L.waiting(row.waitingSets)}</StatusTag>
                )}
                {row.unitPrice === null ? (
                  <span className="text-warning-ink">{L.noPrice}</span>
                ) : (
                  <span className={CELL.number}>{moneyOrDash(row.unitPrice)}</span>
                )}
              </span>
            ),
          },
          { key: C.updatedBy, header: L.updatedBy, cell: (row) => row.updatedByName ?? L.unknown },
          {
            key: C.updatedAt,
            header: L.updatedAt,
            cell: (row) => (
              <span className={CELL.date}>
                {row.updatedAt ? formatDateTime(row.updatedAt) : L.unknown}
              </span>
            ),
          },
          ...(canEdit
            ? [
                {
                  key: C.actions,
                  header: L.action,
                  cell: (row: PlatePriceRow) => (
                    <RowActionsMenu
                      label={`${L.action} ${platePriceName(row)}`}
                      actions={menu(row)}
                    />
                  ),
                },
              ]
            : []),
        ]}
      />
      {canEdit && editing && (
        <PlatePriceDialog
          row={editing.row}
          newTypes={editing.newType ? freeProductTypes(list, editing.row.methodCode) : null}
          close={() => setEditing(null)}
        />
      )}
      {canEdit && removing && (
        <RemovePlatePriceDialog row={removing} close={() => setRemoving(null)} />
      )}
    </DetailSection>
  );
}
