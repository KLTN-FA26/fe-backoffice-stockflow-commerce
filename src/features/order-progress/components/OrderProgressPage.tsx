"use client";

import { useState } from "react";
import { Hourglass } from "lucide-react";

import { PRODUCTION_SCHEDULE_PERMISSIONS, STORAGE_KEYS } from "@/constants";
import {
  ORDER_PROGRESS_COLUMNS,
  ORDER_PROGRESS_LABELS as L,
  ORDER_PROGRESS_VIEWS,
} from "@/constants/labels-order-progress";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { useOrderProgressFilters } from "../filters";
import { useProductionProgress } from "../queries";

import { buildOrderProgressColumns } from "./columns";
import { OrderProgressToolbar } from "./OrderProgressToolbar";
import { progressHeaderFilters } from "./progress-header-filters";
import { SampleRoundDrawer } from "./SampleRoundDrawer";

import type { ProgressRow } from "../types";

const TABS = ORDER_PROGRESS_VIEWS.map((value) => ({ value, label: L.views[value] }));
const COLUMN_KEYS = [...Object.values(ORDER_PROGRESS_COLUMNS), "actions"] as const;
type ProgressColumn = (typeof COLUMN_KEYS)[number];
/** Khách và Đơn bán (mở đơn) + Thao tác luôn hiện. */
const COLUMN_OPTIONS = {
  locked: [ORDER_PROGRESS_COLUMNS.CUSTOMER, ORDER_PROGRESS_COLUMNS.ORDER, "actions"] as const,
};

function OrderProgressContent() {
  const can = usePermissionChecker();
  // UI-only — Backend phải re-check (`GET /production-progress` @RequiresPermission production-schedule:READ, back office)
  const canRead = can(PRODUCTION_SCHEDULE_PERMISSIONS.read);
  // §E6: "Khách tôi phụ trách" mặc định bật cho hồ sơ công việc `sales` (chọn theo quyền đặc trưng, không theo vai trò)
  const filters = useOrderProgressFilters();
  const query = useProductionProgress(filters.params, canRead && filters.ready);
  // Ngăn "Xem mẫu in" theo đợt; dữ liệu là dòng của trang đang xem (BE gửi kèm `latestSampleRound`)
  const [sampleBatchId, setSampleBatchId] = useState<string | null>(null);
  const sampleRow = query.data?.items.find((row) => row.batchId === sampleBatchId);
  const openSample = (row: ProgressRow) => setSampleBatchId(row.batchId);
  const columnState = useColumnVisibility<ProgressColumn>(
    STORAGE_KEYS.adminOrderProgressColumns,
    COLUMN_KEYS,
    COLUMN_OPTIONS,
  );
  const columns = withHeaderFilters(
    buildOrderProgressColumns(can, openSample).filter((c) =>
      columnState.visible.some((key) => key === c.key),
    ),
    progressHeaderFilters(filters, can),
  );
  return (
    <>
      <PageTabs
        tabs={TABS}
        value={filters.view}
        onChange={filters.setView}
        idPrefix="order-progress"
        ariaLabel={L.tabsLabel}
      />
      <PageTabPanel idPrefix="order-progress" value={filters.view}>
        <div className="space-y-3">
          <OrderProgressToolbar
            filters={filters}
            columns={columnState}
            labels={L.columns}
            all={COLUMN_KEYS}
            note={query.data && L.caption(query.data.totalElements, query.data.orderCount)}
          />
          <ServerTableBody
            query={query}
            canRead={canRead}
            columns={columns}
            rowKey={(row) => row.batchId}
            flagRow={(row) => row.late || row.alerts.length > 0}
            noun={L.noun}
            errorCopy={L.errorCopy}
            hasFilters={filters.hasFilters}
            onClearFilters={filters.reset}
            empty={{
              icon: <Hourglass className="size-8" />,
              title: L.empty.title,
              description: L.empty.description,
            }}
            pageSize={filters.paged.pageSize}
            onPageChange={filters.paged.goToPage}
            onPageSizeChange={filters.paged.changePageSize}
            stickyHeader
            emptyInTable
          />
        </div>
      </PageTabPanel>
      {sampleRow && <SampleRoundDrawer row={sampleRow} onClose={() => setSampleBatchId(null)} />}
    </>
  );
}

/**
 * "Tiến độ đơn của khách" (HOP-DONG-API-1 §E6, KE-HOACH §2.4): Sale theo dõi đợt giao đang chờ hàng, chờ khách duyệt mẫu
 * hoặc có nguy cơ trễ để báo khách — mở chat hoặc mở đơn từ từng dòng. Gate `production-schedule:VIEW_PAGE` (trang) +
 * `:READ` (dữ liệu). Không có thông tin nội bộ của xưởng (QUYET-DINH B6).
 */
export function OrderProgressPage() {
  return (
    <PermissionBoundary permissions={[PRODUCTION_SCHEDULE_PERMISSIONS.viewPage]} variant="list">
      <div className="surface-soft">
        <h1 className="sr-only">{L.pageTitle}</h1>
        <OrderProgressContent />
      </div>
    </PermissionBoundary>
  );
}
