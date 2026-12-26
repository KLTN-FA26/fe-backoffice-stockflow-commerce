"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText } from "lucide-react";

import { EINVOICE_PERMISSIONS, EINVOICE_ROUTES, EINVOICE_STORAGE_KEYS } from "@/constants/einvoice";
import { EINVOICE_LABELS } from "@/constants/labels-einvoice";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";

import { needsAttention } from "../selectors";

import { EINVOICE_COPY } from "./copy";
import { DrawUpDialog } from "./DrawUpDialog";
import {
  EINVOICE_COLUMN_KEYS,
  EINVOICE_COLUMNS,
  EINVOICE_LOCKED_COLUMNS,
} from "./einvoice-columns";
import { EInvoiceFilters } from "./EInvoiceFilters";
import { useEInvoiceListState } from "./useEInvoiceListState";

const L = EINVOICE_LABELS.list;

function EInvoiceListContent() {
  const router = useRouter();
  const canRead = useCan(EINVOICE_PERMISSIONS.read);
  const canCreate = useCan(EINVOICE_PERMISSIONS.create);
  const s = useEInvoiceListState(canRead);
  const [drawing, setDrawing] = useState(false);
  const columnState = useColumnVisibility(EINVOICE_STORAGE_KEYS.listColumns, EINVOICE_COLUMN_KEYS, {
    locked: EINVOICE_LOCKED_COLUMNS,
  });
  const columns = EINVOICE_COLUMNS.filter((column) =>
    columnState.visible.some((key) => key === column.key),
  );

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {canRead && canCreate && (
        <HeaderActions>
          <HeaderCreateButton
            aria-label={L.createAria}
            tooltip={L.createTitle}
            onClick={() => setDrawing(true)}
          />
        </HeaderActions>
      )}
      {canRead && <EInvoiceFilters s={s} columns={columnState} />}
      <ServerTableBody
        emptyInTable
        stickyHeader
        query={s.query}
        canRead={canRead}
        columns={columns}
        rowKey={(row) => row.id}
        onRowClick={(row) => router.push(EINVOICE_ROUTES.detail(row.id))}
        flagRow={needsAttention}
        noun="hoá đơn"
        errorCopy={EINVOICE_COPY}
        hasFilters={s.hasFilters}
        onClearFilters={s.clearFilters}
        empty={{
          icon: <FileText className="size-8" />,
          title: L.emptyTitle,
          description: L.emptyDescription,
        }}
        pageSize={s.pageSize}
        onPageChange={s.goToPage}
        onPageSizeChange={s.changePageSize}
        sorting={s.sorting}
      />
      <DrawUpDialog
        orderId={drawing && s.orderId ? s.orderId : null}
        chooseOrder={drawing && !s.orderId}
        onClose={() => setDrawing(false)}
      />
    </div>
  );
}

/**
 * Danh sách hoá đơn điện tử của Kế toán (docs 21 §4.1–4.2): chưa phát hành trước, hạn gần trước;
 * lọc trạng thái / loại / ngày lập / quá hạn phát hành; nháp chờ phát hành, bị từ chối, quá hạn hay
 * nhà cung cấp không biết giao dịch được đánh dấu cần chú ý.
 */
export function EInvoiceList() {
  return (
    <PermissionBoundary permissions={[EINVOICE_PERMISSIONS.viewPage]} variant="list">
      <EInvoiceListContent />
    </PermissionBoundary>
  );
}
