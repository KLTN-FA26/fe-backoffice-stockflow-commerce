"use client";

import { useState } from "react";
import { Link2, Undo2 } from "lucide-react";

import { PRINT_SHAPE_LABELS, PRINT_TYPE_LABELS as T, PRINT_TYPE_PROBLEM_LABELS } from "@/constants";

import { materialLabel, usePrintMaterials } from "@/lib/references/print-materials";

import { printTypeErrorMessage } from "@/features/print-method/errors";
import { useUnassignVariantType } from "@/features/print-method/product-type-mutations";
import { useUnmatchedTemplates } from "@/features/print-method/product-type-queries";

import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { Notice } from "@/components/shared/Notice";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";

import { AssignDialog } from "./AssignDialog";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PrintProductType, UnmatchedTemplate } from "@/features/print-method/types";

const MONO = "font-[family-name:var(--font-mono)] text-[0.8125rem]";
const IN_TABLE = "rounded-none border-0 bg-transparent py-10 whitespace-normal";

/**
 * Mẫu không thuộc loại sản phẩm in đang dùng nào (FE-02 §B2 `/unmatched`) kèm lý do. Gán tay quy cách vào loại cùng hình
 * dạng; quy cách đang gán tay (loại đã tắt / khác hình dạng) bỏ được gán tay để về tự khớp.
 */
export function UnmatchedTable({
  types,
  canEdit,
}: {
  types: readonly PrintProductType[];
  canEdit: boolean;
}) {
  const query = useUnmatchedTemplates();
  const unassign = useUnassignVariantType();
  const [assigning, setAssigning] = useState<UnmatchedTemplate | null>(null);
  const materials = usePrintMaterials();
  const columns: ColumnDef<UnmatchedTemplate>[] = [
    {
      key: "template",
      header: T.colTemplate,
      cell: (r) => (
        <span>
          <span className={MONO}>{r.code}</span> · {r.name}
        </span>
      ),
    },
    { key: "variant", header: T.colVariant, cell: (r) => <span className={MONO}>{r.sku}</span> },
    {
      key: "shape",
      header: T.colShape,
      cell: (r) => (r.shape ? (PRINT_SHAPE_LABELS[r.shape] ?? r.shape) : "—"),
    },
    {
      key: "material",
      header: T.colMaterial,
      cell: (r) => (r.material ? materialLabel(materials.data, r.shape, r.material) : "—"),
    },
    {
      key: "problem",
      header: T.colProblem,
      cell: (r) => PRINT_TYPE_PROBLEM_LABELS[r.problem] ?? r.problem,
    },
    {
      key: "manual",
      header: T.colManual,
      cell: (r) => (r.manualTypeCode ? <span className={MONO}>{r.manualTypeCode}</span> : "—"),
    },
    {
      key: "actions",
      header: T.colActions,
      cell: (r) =>
        canEdit && r.problem !== "NO_MODEL" ? (
          <RowActionsMenu
            label={`${T.colActions} — ${r.sku}`}
            actions={[
              { label: T.assign, icon: Link2, onSelect: () => setAssigning(r) },
              ...(r.manualTypeId
                ? [
                    {
                      label: T.unassign,
                      icon: Undo2,
                      onSelect: () => unassign.mutate({ variantId: r.variantId }),
                    },
                  ]
                : []),
            ]}
          />
        ) : (
          "—"
        ),
    },
  ];

  return (
    <div className="space-y-3">
      <p className="text-ink-secondary text-[0.8125rem]">{T.unmatchedDescription}</p>
      {unassign.isError && <Notice tone="danger">{printTypeErrorMessage(unassign.error)}</Notice>}
      <DataTable
        data={query.data ?? []}
        columns={columns}
        rowKey={(r) => r.templateId}
        stickyHeader
        pageSize={20}
        emptyState={<EmptyState className={IN_TABLE} title={T.unmatchedEmpty} />}
      />
      {assigning && (
        <AssignDialog row={assigning} types={types} onClose={() => setAssigning(null)} />
      )}
    </div>
  );
}
