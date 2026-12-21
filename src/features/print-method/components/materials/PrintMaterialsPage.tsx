"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Layers } from "lucide-react";

import {
  ADMIN_ROUTES,
  PRINT_LIST_LABELS,
  PRINT_MATERIAL_PAGE_LABELS as M,
  PRINT_MATERIAL_STORAGE_KEY,
  PRINT_METHOD_PERMISSIONS,
} from "@/constants";

import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { usePrintMaterials } from "@/lib/references/print-materials";

import { printMethodActions } from "@/features/print-method/lifecycle";
import { matchesMaterial } from "@/features/print-method/list-filters";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";

import {
  MATERIAL_COLUMN_LABELS,
  MATERIAL_COLUMNS,
  MATERIAL_LOCKED_COLUMNS,
  materialColumns,
} from "./material-columns";
import { MaterialFormDialog } from "./MaterialFormDialog";
import { materialHeaderFilters, MaterialListToolbar } from "./MaterialListToolbar";
import { MaterialStatusDialog } from "./MaterialStatusDialog";
import { useMaterialListFilters } from "./useMaterialListFilters";

import type { PrintMaterial } from "@/lib/references/print-materials";

const IN_TABLE = "rounded-none border-0 bg-transparent py-10 whitespace-normal";

type Dialog =
  { kind: "form"; material: PrintMaterial | null } | { kind: "status"; material: PrintMaterial };

function PrintMaterialsContent() {
  const router = useRouter();
  const actions = printMethodActions(usePermissionChecker());
  const query = usePrintMaterials({ enabled: actions.read });
  const filters = useMaterialListFilters();
  const columnState = useColumnVisibility(PRINT_MATERIAL_STORAGE_KEY, MATERIAL_COLUMNS, {
    locked: MATERIAL_LOCKED_COLUMNS,
  });
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);
  if (query.isError)
    return (
      <LoadErrorState error={query.error} copy={M.errorCopy} onRetry={() => void query.refetch()} />
    );
  if (query.isPending && actions.read) return <PageSkeleton variant="list" />;
  const all = query.data ?? [];
  const rows = all.filter((row) => matchesMaterial(row, filters.filter));
  const columns = withHeaderFilters(
    materialColumns({
      onEdit: actions.edit ? (material) => setDialog({ kind: "form", material }) : null,
      onToggle: actions.edit ? (material) => setDialog({ kind: "status", material }) : null,
      onHistory: (material) => router.push(`${ADMIN_ROUTES.printHistory}?material=${material.id}`),
    }).filter((column) => columnState.visible.some((key) => key === column.key)),
    materialHeaderFilters(filters),
  );

  return (
    <div className="surface-soft space-y-4">
      <h1 className="sr-only">{M.listTitle}</h1>
      <HeaderActions>
        <HeaderCreateButton
          onClick={() => actions.create && setDialog({ kind: "form", material: null })}
          disabled={!actions.create}
          aria-label={M.createAria}
          tooltip={actions.create ? M.createTooltip : M.createDenied}
        />
      </HeaderActions>
      <div className="space-y-0">
        <MaterialListToolbar
          filters={filters}
          columns={columnState}
          columnLabels={MATERIAL_COLUMN_LABELS}
          allColumns={MATERIAL_COLUMNS}
        />
        <DataTable
          data={rows}
          columns={columns}
          rowKey={(row) => row.id}
          stickyHeader
          pageSize={20}
          caption={PRINT_LIST_LABELS.caption(rows.length, all.length)}
          emptyState={
            <EmptyState
              className={IN_TABLE}
              icon={<Layers className="size-8" />}
              title={filters.active ? M.noResults : M.emptyTitle}
              description={filters.active ? undefined : M.emptyDescription}
              action={
                filters.active ? (
                  <Button type="button" variant="outline" size="sm" onClick={filters.reset}>
                    {M.clearFilters}
                  </Button>
                ) : undefined
              }
            />
          }
        />
      </div>
      <MaterialFormDialog
        open={dialog?.kind === "form"}
        material={dialog?.kind === "form" ? dialog.material : null}
        onClose={close}
      />
      {dialog?.kind === "status" && (
        <MaterialStatusDialog material={dialog.material} onClose={close} />
      )}
    </div>
  );
}

/**
 * Chất liệu in (chốt 2026-12-20): mã `stock:<mã>` của file 3D, nền, lưu ý cho khách — dữ liệu, không viết cứng. Xem cần
 * `product-print-methods:VIEW_PAGE`; tạo / sửa / ngừng cần CREATE / UPDATE.
 */
export function PrintMaterialsPage() {
  return (
    <PermissionBoundary permissions={[PRINT_METHOD_PERMISSIONS.viewPage]} variant="list">
      <PrintMaterialsContent />
    </PermissionBoundary>
  );
}
