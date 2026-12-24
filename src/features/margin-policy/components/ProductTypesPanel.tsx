"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import {
  MARGIN_POLICY_LABELS as L,
  PRINT_PRODUCT_SHAPE_LABELS,
  PRINT_PRODUCT_TYPE_STATUS_LABELS,
} from "@/constants/labels-margin-policy";
import {
  MARGIN_POLICY_COLUMNS as C,
  MARGIN_POLICY_PAGES as PAGES,
} from "@/constants/margin-policy";

import { formatRatePercent } from "@/lib/format/number";

import { DetailSection } from "@/components/shared/DetailSection";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { SettingsTable } from "@/components/shared/SettingsTable";
import { CELL, ToneDot } from "@/components/shared/column-helpers";

import { typePairActions } from "../lifecycle";
import { labelOf } from "../selectors";
import { RemovePairDialog } from "./RemovePairDialog";
import { TypePairDialog } from "./TypePairDialog";

import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { MarginDefaults, ProductTypePolicy } from "../types";

type WithPair = ProductTypePolicy & { pair: NonNullable<ProductTypePolicy["pair"]> };
const hasPair = (t: ProductTypePolicy): t is WithPair => t.pair !== null;
const percentCell = (value: number | undefined) =>
  value === undefined ? (
    <span className={CELL.empty}>{L.followsCompany}</span>
  ) : (
    <span className={CELL.number}>{formatRatePercent(value)}</span>
  );

interface ProductTypesPanelProps {
  types: ProductTypePolicy[];
  defaults: MarginDefaults;
  canEdit: boolean;
}

/** Layer (b): every print product type, with its own pair or following the company's. */
export function ProductTypesPanel({ types, defaults, canEdit }: ProductTypesPanelProps) {
  // Row snapshots: the dialogs keep the version they opened on.
  const [editing, setEditing] = useState<ProductTypePolicy | null>(null);
  const [removing, setRemoving] = useState<WithPair | null>(null);
  const menu = (t: ProductTypePolicy): RowAction[] =>
    typePairActions(t, canEdit).map((action) => {
      if (action === "set") return { label: L.setPair, icon: Plus, onSelect: () => setEditing(t) };
      if (action === "edit")
        return { label: L.editPair, icon: Pencil, onSelect: () => setEditing(t) };
      return {
        label: L.removePair,
        icon: Trash2,
        danger: true,
        onSelect: () => hasPair(t) && setRemoving(t),
      };
    });
  return (
    <DetailSection title={L.types} bare>
      <SettingsTable
        rows={types}
        rowKey={(t) => t.printProductTypeId}
        caption={L.types}
        pageKey={PAGES.types}
        columns={[
          { key: C.name, header: L.type, cell: (t) => t.name },
          {
            key: C.shape,
            header: L.shape,
            cell: (t) => labelOf(PRINT_PRODUCT_SHAPE_LABELS, t.shape),
          },
          {
            key: C.status,
            header: L.status,
            cell: (t) => (
              <ToneDot
                tone={t.status === "ACTIVE" ? "positive" : "neutral"}
                label={labelOf(PRINT_PRODUCT_TYPE_STATUS_LABELS, t.status)}
              />
            ),
          },
          {
            key: C.min,
            header: L.min,
            align: "right",
            cell: (t) => percentCell(t.pair?.minMarkupPercent),
          },
          {
            key: C.target,
            header: L.target,
            align: "right",
            cell: (t) => percentCell(t.pair?.targetMarkupPercent),
          },
          ...(canEdit
            ? [
                {
                  key: C.actions,
                  header: L.action,
                  cell: (t: ProductTypePolicy) => (
                    <RowActionsMenu label={`${L.action} ${t.name}`} actions={menu(t)} />
                  ),
                },
              ]
            : []),
        ]}
      />
      {canEdit && editing && (
        <TypePairDialog type={editing} defaults={defaults} close={() => setEditing(null)} />
      )}
      {canEdit && removing && (
        <RemovePairDialog type={removing} defaults={defaults} close={() => setRemoving(null)} />
      )}
    </DetailSection>
  );
}
