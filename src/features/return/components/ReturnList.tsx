"use client";

import { useRouter } from "next/navigation";
import { parseAsBoolean, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { Undo2 } from "lucide-react";

import { RETURN_LABELS } from "@/constants/labels-return";
import { RETURN_ROUTES, RETURN_STORAGE_KEYS, RMA_PERMISSIONS } from "@/constants/returns";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePagedList } from "@/hooks/use-paged-list";
import { useRowHighlight } from "@/hooks/use-row-highlight";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { useResponsibleToMeFilter } from "@/components/backoffice/work-profiles";
import { Notice } from "@/components/shared/Notice";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { matchesReturnRow } from "../list-filters";
import { useReturns } from "../queries";

import { RETURN_COPY } from "./primitives";
import { ReturnListToolbar } from "./ReturnListToolbar";
import { useReturnTableConfig } from "./return-table-config";
import { useReturnStatusFilter } from "./useReturnStatusFilter";

const L = RETURN_LABELS;
const NO_SORT = new Set<string>();
const TABS = ["open", "all"] as const;
/** Mở trang ở "Tất cả" (WF05, chủ sở hữu chốt); "Đang xử lý" là một tab chọn thêm (`?tab=open`). */
const DEFAULT_TAB = "all" satisfies (typeof TABS)[number];
type Tab = (typeof TABS)[number] | "vat";
const TAB_IDS = "returns";
const ROUTE_SEGMENT = RETURN_ROUTES.list.split("/").at(-1);

function ReturnListContent() {
  const router = useRouter();
  const canRead = useCan(RMA_PERMISSIONS.read);
  const paged = usePagedList(RETURN_STORAGE_KEYS.listConfig, NO_SORT);
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS).withDefault(DEFAULT_TAB));
  // `?vatAdjustment=true` là link của menu Kế toán / thông báo EINVOICE_RETURN_UNADJUSTED — tab riêng
  const [vat, setVat] = useQueryState("vatAdjustment", parseAsBoolean);
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const search = useDebouncedValue(q, 300);
  const active: Tab = vat ? "vat" : tab;
  const status = useReturnStatusFilter(active === "open");
  // Q-8: "Khách của tôi" — trang mở ra thấy tất cả, kể cả hồ sơ Kinh doanh (WF05): chỉ bật khi URL nói; chờ biết hồ sơ rồi mới tải
  const mine = useResponsibleToMeFilter({ defaultForSales: false });
  const query = useReturns(
    {
      page: paged.apiPage,
      size: paged.pageSize,
      statuses: status.statuses,
      vatAdjustment: active === "vat" ? true : undefined,
      search: search || undefined,
      responsibleToMe: mine.value || undefined,
    },
    { enabled: canRead && mine.value !== undefined },
  );
  // Vào bằng nút của toast sau khi kho xác nhận phiếu (`?highlight=<id yêu cầu>`): yêu cầu nổi lên rồi mờ
  const highlight = useRowHighlight(!!query.data);
  const { headerFilters, columnState, columns } = useReturnTableConfig(
    active === "vat",
    status,
    paged.resetPage,
  );
  const changeTab = (next: Tab) => {
    void setVat(next === "vat" ? true : null);
    if (next !== "vat") void setTab(next);
    // Lựa chọn trạng thái theo phạm vi tab — đổi tab thì bỏ
    status.clear();
    paged.resetPage();
  };
  const clearAll = () => {
    void setQ("");
    status.clear();
    headerFilters.clear();
    // Về mặc định (tắt "Khách của tôi")
    mine.reset();
    paged.resetPage();
  };

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      <ReturnListToolbar
        tabs={
          <PageTabs<Tab>
            inline
            idPrefix={TAB_IDS}
            ariaLabel={L.pageTitle}
            value={active}
            onChange={changeTab}
            tabs={[
              { value: "all", label: L.tabs.all },
              { value: "open", label: L.tabs.open },
              { value: "vat", label: L.tabs.vatAdjustment },
            ]}
          />
        }
        search={q}
        onSearchChange={(value) => {
          void setQ(value || null);
          paged.resetPage();
        }}
        filters={headerFilters}
        status={status}
        onStatusChange={paged.resetPage}
        responsibleToMe={mine.value === true}
        responsibleToMeChanged={!mine.isDefault}
        onResponsibleToMeChange={(next) => {
          mine.set(next);
          paged.resetPage();
        }}
        onResponsibleToMeReset={() => {
          mine.reset();
          paged.resetPage();
        }}
        columns={columnState}
        onResetAll={() => {
          clearAll();
          columnState.reset();
        }}
      />
      <PageTabPanel idPrefix={TAB_IDS} value={active}>
        {active === "vat" && (
          <Notice tone="info" className="mb-3">
            {L.vatAdjustmentHint}
          </Notice>
        )}
        <ServerTableBody
          query={query}
          canRead={canRead}
          columns={columns}
          rowKey={(row) => row.id}
          dense
          rowHighlight={(row) => highlight.phaseOf(row.id)}
          onRowClick={(row) => router.push(RETURN_ROUTES.detail(row.id))}
          noun="yêu cầu trả hàng"
          errorCopy={RETURN_COPY}
          // "Khách của tôi" ở mặc định của hồ sơ không phải bộ lọc (rỗng là "chưa có yêu cầu", không phải "không khớp")
          hasFilters={!!search || status.active || headerFilters.active || !mine.isDefault}
          onClearFilters={clearAll}
          rowFilter={{
            active: headerFilters.active,
            match: (row) => matchesReturnRow(row, headerFilters.values),
          }}
          empty={{
            icon: <Undo2 className="size-8" />,
            title: L.emptyTitle,
            description: L.emptyDescription,
          }}
          pageSize={paged.pageSize}
          onPageChange={paged.goToPage}
          onPageSizeChange={paged.changePageSize}
          stickyHeader
          emptyInTable
        />
      </PageTabPanel>
    </div>
  );
}

/**
 * Hàng đợi yêu cầu trả hàng (docs 17 §4.10): Sale duyệt / từ chối, kho xem yêu cầu chờ hàng về, Kế toán xem tab
 * "Cần hoá đơn điều chỉnh" (BE `GET /returns?vatAdjustment=true`, docs 21 §4.4). Mở trang cần `sales-rmas:VIEW_PAGE`.
 */
export function ReturnList() {
  useBreadcrumbLabel(ROUTE_SEGMENT, L.pageTitle);
  return (
    <PermissionBoundary permissions={[RMA_PERMISSIONS.viewPage]} variant="list">
      <ReturnListContent />
    </PermissionBoundary>
  );
}
