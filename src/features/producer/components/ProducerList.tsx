"use client";

import { useState } from "react";
import { Factory } from "lucide-react";

import { PRODUCER_PERMISSIONS, PRODUCTION_LABELS, STORAGE_KEYS } from "@/constants";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { producerActions } from "@/features/producer/lifecycle";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";

import {
  buildProducerColumns,
  LOCKED_PRODUCER_COLUMNS,
  PRODUCER_COLUMN_KEYS,
  producerHeaderFilters,
} from "./list/columns";
import { ProducerToolbar } from "./list/ProducerToolbar";
import { useProducerListState } from "./list/useProducerListState";
import { ProducerFormDialog } from "./ProducerFormDialog";

import type { Producer } from "@/features/producer/types";

const L = PRODUCTION_LABELS.producer;

type Dialog = { kind: "create" } | { kind: "edit"; producer: Producer };

function ProducerListContent() {
  const can = usePermissionChecker();
  const actions = producerActions({ can });
  const s = useProducerListState(actions.read);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const columnState = useColumnVisibility(
    STORAGE_KEYS.adminProducersColumns,
    PRODUCER_COLUMN_KEYS,
    {
      locked: LOCKED_PRODUCER_COLUMNS,
    },
  );
  const onEdit = actions.edit
    ? (producer: Producer) => setDialog({ kind: "edit", producer })
    : null;
  const columns = withHeaderFilters(
    buildProducerColumns(onEdit).filter((column) =>
      columnState.visible.some((key) => key === column.key),
    ),
    producerHeaderFilters(s),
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
      {actions.read && <ProducerToolbar s={s} columns={columnState} />}
      <ServerTableBody
        query={s.query}
        canRead={actions.read}
        columns={columns}
        rowKey={(row) => row.id}
        onRowClick={onEdit ?? undefined}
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
        stickyHeader
      />
      {dialog?.kind === "create" && <ProducerFormDialog onClose={() => setDialog(null)} />}
      {dialog?.kind === "edit" && (
        <ProducerFormDialog producer={dialog.producer} onClose={() => setDialog(null)} />
      )}
    </div>
  );
}

/**
 * Danh mục đơn vị sản xuất (docs 17 §4.3): xưởng / đối tác in nhận Đơn sản xuất. Xem cần `sales-producers:READ`;
 * thêm cần `:CREATE`, sửa / ngừng dùng cần `:UPDATE` (Điều phối sản xuất — UI-only, Backend phải re-check).
 */
export function ProducerList() {
  return (
    <PermissionBoundary permissions={[PRODUCER_PERMISSIONS.viewPage]} variant="list">
      <ProducerListContent />
    </PermissionBoundary>
  );
}
