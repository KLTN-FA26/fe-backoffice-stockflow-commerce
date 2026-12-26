"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";

import { PRINT_RULES_LABELS as R } from "@/constants";

import { layoutName } from "@/lib/domain/print-layout";

import { printMethodErrorMessage } from "@/features/print-method/errors";
import { useDeleteVariantRule } from "@/features/print-method/rules-mutations";
import { useVariantRules } from "@/features/print-method/rules-queries";
import { overrideSummary } from "@/features/print-method/rules-selectors";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { EmptyState } from "@/components/shared/EmptyState";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { Button } from "@/components/ui/button";

import { ExceptionDialog } from "./ExceptionDialog";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { VariantRule } from "@/features/print-method/types";

const IN_TABLE = "rounded-none border-0 bg-transparent py-8 whitespace-normal";

/**
 * Ngoại lệ theo quy cách (FE-02 §B3): một ô (cách in, kiểu vùng in) sửa riêng cho quy cách này, lý do bắt buộc. Xoá →
 * ô theo lại ma trận (hộp xác nhận). Thêm / sửa / xoá cần `product-print-methods:UPDATE`.
 */
export function ExceptionsPanel({
  variantId,
  shape,
  canEdit,
}: {
  variantId: string;
  /** Hình dạng của quy cách này: hộp gọi tên kiểu vùng in theo mặt. */
  shape: string | null;
  canEdit: boolean;
}) {
  const rules = useVariantRules(variantId);
  const remove = useDeleteVariantRule();
  const [editing, setEditing] = useState<{ rule: VariantRule | null } | null>(null);
  const [deleting, setDeleting] = useState<VariantRule | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const columns: ColumnDef<VariantRule>[] = [
    {
      key: "method",
      header: R.colMethod,
      cell: (r) => <span className="font-medium">{r.methodName}</span>,
    },
    {
      key: "layout",
      header: R.colLayout,
      cell: (r) => layoutName(shape, r.printLayout),
    },
    { key: "allowed", header: R.colAllowed, cell: (r) => (r.allowed ? R.allowedYes : R.allowedNo) },
    { key: "override", header: R.colOverride, cell: (r) => (r.allowed ? overrideSummary(r) : "—") },
    { key: "reason", header: R.colReason, className: "whitespace-normal", cell: (r) => r.reason },
    {
      key: "actions",
      header: R.colActions,
      cell: (r) =>
        canEdit ? (
          <RowActionsMenu
            label={`${R.colActions} — ${r.methodCode} ${r.printLayout}`}
            actions={[
              { label: R.editException, icon: Pencil, onSelect: () => setEditing({ rule: r }) },
              {
                label: R.deleteException,
                icon: Trash2,
                danger: true,
                onSelect: () => setDeleting(r),
              },
            ]}
          />
        ) : (
          "—"
        ),
    },
  ];

  return (
    <DetailPanel
      title={R.exceptions}
      description={R.exceptionsDescription}
      count={rules.data?.length}
      flush
      actions={
        canEdit ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => setEditing({ rule: null })}
          >
            <Plus className="text-dot-info size-3.5" aria-hidden />
            {R.addException}
          </Button>
        ) : undefined
      }
    >
      <DataTable
        className="rounded-none border-0 shadow-none"
        data={rules.data ?? []}
        columns={columns}
        rowKey={(r) => r.id}
        pageSize={20}
        emptyState={<EmptyState className={IN_TABLE} title={R.exceptionsEmpty} />}
      />
      <ExceptionDialog
        open={editing != null}
        variantId={variantId}
        shape={shape}
        rule={editing?.rule ?? null}
        onClose={() => setEditing(null)}
      />
      <ConfirmDialog
        open={deleting != null}
        onOpenChange={(next) => !next && !remove.isPending && setDeleting(null)}
        title={R.deleteTitle}
        description={R.deleteDescription}
        confirmLabel={R.deleteException}
        loading={remove.isPending}
        closeOnConfirm={false}
        error={deleteError}
        onConfirm={() =>
          deleting &&
          remove.mutate(
            { id: deleting.id, version: deleting.version },
            {
              onSuccess: () => setDeleting(null),
              onError: (failure) => setDeleteError(printMethodErrorMessage(failure)),
            },
          )
        }
      />
    </DetailPanel>
  );
}
