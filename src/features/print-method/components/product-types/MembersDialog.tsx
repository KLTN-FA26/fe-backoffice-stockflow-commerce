"use client";

import { Undo2 } from "lucide-react";

import { PRINT_TYPE_LABELS as T, PRINT_TYPE_SOURCE_LABELS } from "@/constants";

import { printTypeErrorMessage } from "@/features/print-method/errors";
import { useUnassignVariantType } from "@/features/print-method/product-type-mutations";
import { useTypeMembers } from "@/features/print-method/product-type-queries";

import { DataTable } from "@/components/shared/DataTable";
import { FormDialog } from "@/components/shared/FormDialog";
import { Notice } from "@/components/shared/Notice";
import { CELL } from "@/components/shared/column-helpers";
import { Button } from "@/components/ui/button";
import { DialogHeader, DialogTitle } from "@/components/ui/dialog";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PrintProductType, TypeMember } from "@/features/print-method/types";

/**
 * Quy cách thuộc một loại (FE-02 §B2 `/variants`): nguồn Gán tay / Tự khớp, các mẫu của quy cách. Quy cách gán tay có nút
 * "Bỏ gán tay" (về tự khớp) cho người có quyền sửa.
 */
export function MembersDialog({
  type,
  canEdit,
  onClose,
}: {
  type: PrintProductType | null;
  canEdit: boolean;
  onClose: () => void;
}) {
  const members = useTypeMembers(type?.id ?? null);
  const unassign = useUnassignVariantType();
  const columns: ColumnDef<TypeMember>[] = [
    {
      key: "sku",
      header: T.colVariant,
      cell: (row) => <span className={CELL.sku}>{row.sku}</span>,
    },
    {
      key: "name",
      header: T.colName,
      cell: (row) => <span className={CELL.name}>{row.variantName ?? "—"}</span>,
    },
    {
      key: "source",
      header: T.colSource,
      cell: (row) => PRINT_TYPE_SOURCE_LABELS[row.source] ?? row.source,
    },
    {
      key: "templates",
      header: T.colTemplate,
      cell: (row) => row.templates.map((template) => template.code).join(", ") || "—",
    },
    {
      key: "actions",
      header: T.colActions,
      cell: (row) =>
        canEdit && row.source === "MANUAL" ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="gap-1"
            disabled={unassign.isPending}
            onClick={() => unassign.mutate({ variantId: row.variantId })}
          >
            <Undo2 className="size-3.5" aria-hidden />
            {T.unassign}
          </Button>
        ) : (
          "—"
        ),
    },
  ];

  return (
    <FormDialog
      open={type != null}
      onOpenChange={(next) => !next && onClose()}
      className="sm:max-w-3xl"
    >
      {type && (
        <div className="space-y-3 p-5">
          <DialogHeader>
            <DialogTitle>{T.membersTitle(type.name)}</DialogTitle>
          </DialogHeader>
          {unassign.isError && (
            <Notice tone="danger">{printTypeErrorMessage(unassign.error)}</Notice>
          )}
          {members.data && members.data.length === 0 ? (
            <p className="text-ink-tertiary text-[0.8125rem]">{T.membersEmpty}</p>
          ) : (
            <DataTable
              data={members.data ?? []}
              columns={columns}
              rowKey={(row) => row.variantId}
              pageSize={10}
            />
          )}
        </div>
      )}
    </FormDialog>
  );
}
