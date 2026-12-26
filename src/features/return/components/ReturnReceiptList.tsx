"use client";

import { useRouter } from "next/navigation";
import { parseAsBoolean, parseAsString, useQueryState } from "nuqs";
import { PackageOpen } from "lucide-react";

import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { GOODS_RECEIPT_PERMISSIONS } from "@/constants/permissions";
import { RETURN_ROUTES } from "@/constants/returns";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { CreateReturnReceiptDialog } from "./CreateReturnReceiptDialog";
import { RETURN_RECEIPT_COPY } from "./primitives";
import { returnReceiptColumns } from "./receipt-columns";
import { ReturnReceiptListToolbar } from "./ReturnReceiptListToolbar";
import { RETURN_RECEIPT_TABS, useReturnReceiptListState } from "./useReturnReceiptListState";

const L = RETURN_RECEIPT_LABELS;
const TAB_IDS = "return-receipts";
const ROUTE_SEGMENT = RETURN_ROUTES.receipts.list.split("/").at(-1);

function ReturnReceiptListContent() {
  const router = useRouter();
  // UI-only — Backend phải re-check (`procurement-goods-receipts:CREATE`, ReturnReceiptController)
  const canCreate = useCan(GOODS_RECEIPT_PERMISSIONS.create);
  const s = useReturnReceiptListState();
  // Link "Lập phiếu nhập hàng hoàn" từ chi tiết RMA: `?create=true&returnRequestId=…`
  const [creating, setCreating] = useQueryState("create", parseAsBoolean);
  const [returnRequestId, setReturnRequestId] = useQueryState("returnRequestId", parseAsString);
  const columns = returnReceiptColumns(
    s.columnState.visible,
    s.tab === "all" ? { values: s.statuses, onChange: s.setStatuses } : null,
  );
  const closeCreate = () => {
    void setCreating(null);
    void setReturnRequestId(null);
  };

  return (
    <div className="surface-soft space-y-3">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {/* Nút "Tạo mới" trên thanh breadcrumb (backoffice-erp-ui A1) */}
      {canCreate && (
        <HeaderActions>
          <HeaderCreateButton
            aria-label={L.createAria}
            tooltip={L.createTooltip}
            onClick={() => void setCreating(true)}
          />
        </HeaderActions>
      )}
      {s.canRead && (
        <ReturnReceiptListToolbar
          tabs={
            <PageTabs
              inline
              idPrefix={TAB_IDS}
              ariaLabel={L.pageTitle}
              value={s.tab}
              onChange={s.changeTab}
              tabs={RETURN_RECEIPT_TABS.map((value) => ({ value, label: L.tabs[value] }))}
            />
          }
          search={s.q}
          onSearchChange={s.setSearch}
          statuses={s.statuses}
          onClearStatuses={() => s.setStatuses([])}
          columns={s.columnState}
          onResetAll={s.resetAll}
        />
      )}
      <PageTabPanel idPrefix={TAB_IDS} value={s.tab}>
        <ServerTableBody
          query={s.query}
          canRead={s.canRead}
          columns={columns}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(RETURN_ROUTES.receipts.detail(row.id))}
          noun="phiếu nhập hàng hoàn"
          errorCopy={RETURN_RECEIPT_COPY}
          hasFilters={s.hasFilters}
          onClearFilters={s.clearFilters}
          empty={{
            icon: <PackageOpen className="size-8" />,
            title: L.emptyTitle,
            description: L.emptyDescription,
          }}
          pageSize={s.paged.pageSize}
          onPageChange={s.paged.goToPage}
          onPageSizeChange={s.paged.changePageSize}
          stickyHeader
          emptyInTable
        />
      </PageTabPanel>
      <CreateReturnReceiptDialog
        open={canCreate && creating === true}
        returnRequestId={returnRequestId ?? undefined}
        onClose={closeCreate}
      />
    </div>
  );
}

/**
 * Phiếu nhập hàng hoàn (docs 03 §4.2, BR-14; BE `/goods-receipts/returns`): hàng của yêu cầu trả hàng đã duyệt hoặc
 * chuyến bên vận chuyển hoàn về, nhận theo LPN vào khu cách ly. Quyền theo phiếu nhận (`procurement-goods-receipts`).
 */
export function ReturnReceiptList() {
  useBreadcrumbLabel(ROUTE_SEGMENT, L.pageTitle);
  return (
    <PermissionBoundary permissions={[GOODS_RECEIPT_PERMISSIONS.viewPage]} variant="list">
      <ReturnReceiptListContent />
    </PermissionBoundary>
  );
}
