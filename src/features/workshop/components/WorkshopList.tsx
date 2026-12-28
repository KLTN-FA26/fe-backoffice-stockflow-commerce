"use client";

import { useState } from "react";
import { Factory } from "lucide-react";

import {
  PRODUCTION_ORDER_PERMISSIONS,
  STORAGE_KEYS,
  WORKSHOP_COLUMNS,
  WORKSHOP_LABELS as L,
  WORKSHOP_PERMISSIONS,
} from "@/constants";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { workshopActions } from "@/features/workshop/lifecycle";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";
import { WorkshopsLoadFailed } from "@/components/shared/WorkshopsLoadFailed";

import {
  buildWorkshopColumns,
  LOCKED_WORKSHOP_COLUMNS,
  WORKSHOP_COLUMN_KEYS,
  workshopHeaderFilters,
} from "./list/columns";
import { useWorkshopListState } from "./list/useWorkshopListState";
import { WorkshopToolbar } from "./list/WorkshopToolbar";
import { WorkshopFormDialog } from "./WorkshopFormDialog";
import { WorkshopStatusDialog } from "./WorkshopStatusDialog";

import type { Workshop } from "@/features/workshop/types";

type Dialog = { kind: "create" } | { kind: "edit" | "status"; workshop: Workshop };

function WorkshopListContent() {
  const can = usePermissionChecker();
  const actions = workshopActions(can);
  const s = useWorkshopListState(actions.read);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const closeDialog = () => setDialog(null);
  const columnState = useColumnVisibility(
    STORAGE_KEYS.adminWorkshopsColumns,
    WORKSHOP_COLUMN_KEYS,
    { locked: LOCKED_WORKSHOP_COLUMNS },
  );
  const handlers = actions.edit
    ? {
        onEdit: (workshop: Workshop) => setDialog({ kind: "edit", workshop }),
        onChangeStatus: (workshop: Workshop) => setDialog({ kind: "status", workshop }),
      }
    : null;
  const columns = withHeaderFilters(
    buildWorkshopColumns(handlers, {
      loading: s.progress.isPending,
      canOpenOrders:
        can(PRODUCTION_ORDER_PERMISSIONS.viewPage) && can(PRODUCTION_ORDER_PERMISSIONS.read),
    }).filter((column) => columnState.visible.some((key) => key === column.key)),
    workshopHeaderFilters(s),
  );

  return (
    // Style Vercel (`.surface-soft`): không title hiển thị — tên trang ở breadcrumb
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {/* Nút tạo mới trên thanh breadcrumb (backoffice-erp-ui A1); thiếu quyền → khoá kèm lý do */}
      <HeaderActions>
        <HeaderCreateButton
          onClick={() => actions.create && setDialog({ kind: "create" })}
          disabled={!actions.create}
          aria-label={L.createAria}
          tooltip={actions.create ? L.createTooltip : L.createDenied}
        />
      </HeaderActions>
      {actions.read && <WorkshopToolbar s={s} columns={columnState} />}
      {s.query.isSuccess && (
        <p className="text-ink-secondary mb-2 text-[0.8125rem]">{L.progressNote}</p>
      )}
      {/* Danh sách xưởng vẫn dùng được khi chỉ số thùng bị lỗi */}
      {s.query.isSuccess && s.progress.isError && (
        <WorkshopsLoadFailed message={L.progressFailed} onRetry={() => void s.progress.refetch()} />
      )}
      <ServerTableBody
        query={s.query}
        canRead={actions.read}
        columns={columns}
        rowKey={(row) => row.id}
        onRowClick={handlers?.onEdit}
        emptyInTable
        noun={L.noun}
        errorCopy={L.errorCopy}
        hasFilters={s.hasFilters}
        onClearFilters={s.clearFilters}
        empty={{
          icon: <Factory className="size-8" />,
          title: L.emptyTitle,
          description: L.emptyDescription,
        }}
        pageSize={s.pageSize}
        onPageChange={s.setPage}
        onPageSizeChange={s.changePageSize}
        sorting={{
          key: s.remainingSort && WORKSHOP_COLUMNS.REMAINING,
          direction: s.remainingSort ?? "asc",
          onChange: (_key, direction) => s.setRemainingSort(direction),
        }}
        stickyHeader
      />
      {dialog?.kind === "create" && <WorkshopFormDialog onClose={closeDialog} />}
      {dialog?.kind === "edit" && (
        <WorkshopFormDialog workshop={dialog.workshop} onClose={closeDialog} />
      )}
      {dialog?.kind === "status" && (
        <WorkshopStatusDialog workshop={dialog.workshop} onClose={closeDialog} />
      )}
    </div>
  );
}

/**
 * Xưởng in của các kho (ADR-0023): xưởng nhận Đơn sản xuất và giữ khuôn. Xem cần `workshops:READ`; thêm cần `:CREATE`, sửa /
 * ngừng dùng / dùng lại cần `:UPDATE` (Điều phối sản xuất — UI-only, Backend phải re-check).
 */
export function WorkshopList() {
  return (
    <PermissionBoundary permissions={[WORKSHOP_PERMISSIONS.read]} variant="list">
      <WorkshopListContent />
    </PermissionBoundary>
  );
}
