"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";

import { PRICING_LABELS as L, PRICING_ERRORS } from "@/constants/labels-pricing-settings";
import { PRICING_COLUMNS as C, PRICING_PAGES as PAGES } from "@/constants/settings-table";

import { serverErrorMessage } from "@/lib/api/error-message";
import { formatMoney } from "@/lib/format/money";
import { formatRatePercent } from "@/lib/format/number";

import { SettingsQueryState } from "@/components/backoffice/SettingsQueryState";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DetailSection } from "@/components/shared/DetailSection";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { SettingsTable } from "@/components/shared/SettingsTable";

import { useDeletePlateFee } from "../mutations";
import { usePlateFees } from "../queries";
import { plateProduct } from "../selectors";
import { PlateFeeDialog } from "./PlateFeeDialog";

import type { PlateFee } from "../types";

interface PlateFeesPanelProps {
  canEdit: boolean;
}

export function PlateFeesPanel({ canEdit }: PlateFeesPanelProps) {
  const query = usePlateFees(true);
  const [editing, setEditing] = useState<PlateFee | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<PlateFee | null>(null);
  const [error, setError] = useState<string | null>(null);
  const remove = useDeletePlateFee();
  return (
    <DetailSection title={L.plates} bare>
      {canEdit && (
        <HeaderActions>
          <HeaderCreateButton
            aria-label={L.create}
            tooltip={L.create}
            onClick={() => setEditing(null)}
          />
        </HeaderActions>
      )}
      <SettingsQueryState
        pending={query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
      />
      {query.data && (
        <SettingsTable
          rows={query.data}
          rowKey={(r) => r.id}
          caption={L.plates}
          pageKey={PAGES.plates}
          columns={[
            { key: C.productId, header: L.product, cell: plateProduct },
            { key: C.colourCount, header: L.colours, cell: (r) => r.colourCount ?? L.anyColours },
            {
              key: C.amount,
              header: L.amount,
              align: "right",
              cell: (r) => formatMoney(r.amount, "VND"),
            },
            {
              key: C.taxRatePercent,
              header: L.tax,
              align: "right",
              cell: (r) =>
                r.taxRatePercent === null ? L.standardTax : formatRatePercent(r.taxRatePercent),
            },
            {
              key: C.actions,
              header: L.action,
              cell: (r) =>
                canEdit && (
                  <RowActionsMenu
                    label={L.action}
                    actions={[
                      { label: L.edit, icon: Pencil, onSelect: () => setEditing(r) },
                      {
                        label: L.remove,
                        icon: Trash2,
                        danger: true,
                        onSelect: () => {
                          setError(null);
                          setDeleting(r);
                        },
                      },
                    ]}
                  />
                ),
            },
          ]}
        />
      )}
      {canEdit && editing !== undefined && (
        <PlateFeeDialog row={editing} close={() => setEditing(undefined)} />
      )}
      <ConfirmDialog
        open={canEdit && !!deleting}
        onOpenChange={(v) => !v && setDeleting(null)}
        title={L.remove}
        description={L.deleteDescription}
        confirmLabel={L.remove}
        loading={remove.isPending}
        closeOnConfirm={false}
        error={error}
        onConfirm={() => {
          if (canEdit && deleting)
            remove.mutate(
              { id: deleting.id, version: deleting.version },
              {
                onSuccess: () => setDeleting(null),
                onError: (e) => setError(serverErrorMessage(e, PRICING_ERRORS)),
              },
            );
        }}
      />
    </DetailSection>
  );
}
