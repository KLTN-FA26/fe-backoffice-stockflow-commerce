"use client";

import { Truck } from "lucide-react";
import { useRouter } from "next/navigation";
import { parseAsStringLiteral, useQueryState } from "nuqs";

import { ADMIN_ROUTES } from "@/constants";
import {
  FREIGHT_OVERRUN_LABELS as L,
  FREIGHT_OVERRUN_STATUS_LABELS,
} from "@/constants/labels-freight";
import { FREIGHT_OVERRUN_PERMISSIONS } from "@/constants/permissions";
import { FREIGHT_OVERRUN_REVIEW_STATUSES } from "@/constants/statuses";
import { STORAGE_KEYS } from "@/constants/storage-keys";

import { usePagedList } from "@/hooks/use-paged-list";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { ListToolbar } from "@/components/shared/ListToolbar";

import { useFreightOverrunReviews } from "../queries";
import {
  FREIGHT_OVERRUN_ALL,
  FREIGHT_OVERRUN_DEFAULT_FILTER,
  FREIGHT_OVERRUN_STATUS_FILTERS,
  statusParam,
} from "../selectors";
import { FREIGHT_OVERRUN_COPY } from "./copy";
import { FREIGHT_OVERRUN_COLUMNS } from "./list-columns";

import type { FreightOverrunReviewStatus } from "@/constants/statuses";

const NO_SORT = new Set<string>();
const STATUS_OPTIONS = FREIGHT_OVERRUN_REVIEW_STATUSES.map((value) => ({
  value,
  label: FREIGHT_OVERRUN_STATUS_LABELS[value],
}));

/**
 * Bộ lọc trạng thái trên URL (`?status=`, BE nhận MỘT trạng thái). Mặc định REQUESTED — cùng tham số mà ô "Chuyến xe chờ
 * duyệt vượt ngân sách" của "Việc của bạn" đếm, nên số trên ô bằng số dòng mở ra (HOP-DONG-API §5.2); `ALL` = mọi trạng thái.
 */
function useStatusFilter() {
  return useQueryState(
    "status",
    parseAsStringLiteral(FREIGHT_OVERRUN_STATUS_FILTERS).withDefault(
      FREIGHT_OVERRUN_DEFAULT_FILTER,
    ),
  );
}

function FreightOverrunListContent() {
  const router = useRouter();
  // UI-only — Backend phải re-check (fulfillment-freight-overruns:READ, phạm vi kho)
  const canRead = useCan(FREIGHT_OVERRUN_PERMISSIONS.read);
  const paged = usePagedList(STORAGE_KEYS.adminFreightOverrunsConfig, NO_SORT);
  const [filter, setFilter] = useStatusFilter();
  const query = useFreightOverrunReviews(
    { page: paged.apiPage, size: paged.pageSize, status: statusParam(filter) },
    { enabled: canRead },
  );
  const status = statusParam(filter);
  const changed = filter !== FREIGHT_OVERRUN_DEFAULT_FILTER;
  const setStatus = (next: FreightOverrunReviewStatus | typeof FREIGHT_OVERRUN_ALL | null) => {
    void setFilter(next);
    paged.resetPage();
  };

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {canRead && (
        <ListToolbar<FreightOverrunReviewStatus, never, never>
          controlsIn="summary"
          statusOptions={STATUS_OPTIONS}
          selectedStatuses={status ? [status] : []}
          onToggleStatus={(next) => setStatus(next === status ? FREIGHT_OVERRUN_ALL : next)}
          onClearStatuses={() => setStatus(FREIGHT_OVERRUN_ALL)}
          hasStatusFilter={changed}
          summaryItems={
            changed
              ? [
                  {
                    label: L.statusChip,
                    value: status ? FREIGHT_OVERRUN_STATUS_LABELS[status] : L.allStatuses,
                    active: true,
                    onClear: () => setStatus(null),
                  },
                ]
              : []
          }
          onResetAll={() => setStatus(null)}
          resetDisabled={!changed}
        />
      )}
      <ServerTableBody
        query={query}
        canRead={canRead}
        columns={FREIGHT_OVERRUN_COLUMNS}
        rowKey={(row) => row.id}
        onRowClick={(row) => router.push(ADMIN_ROUTES.freightOverruns.detail(row.id))}
        noun={L.noun}
        errorCopy={FREIGHT_OVERRUN_COPY}
        hasFilters={changed}
        onClearFilters={() => setStatus(null)}
        empty={{
          icon: <Truck className="size-8" />,
          title: L.emptyTitle,
          description: L.emptyDescription,
        }}
        pageSize={paged.pageSize}
        onPageChange={paged.goToPage}
        onPageSizeChange={paged.changePageSize}
        stickyHeader
        emptyInTable
      />
    </div>
  );
}

/**
 * Hàng chờ duyệt giá xe vượt ngân sách chuyến (QUYET-DINH VC-12): Quản lý kinh doanh duyệt / từ chối; Điều phối xem kết quả.
 * Mặc định các yêu cầu đang chờ, cũ nhất trước (BE). Cổng trang: `fulfillment-freight-overruns:READ` (resource không có
 * VIEW_PAGE).
 */
export function FreightOverrunList() {
  return (
    <PermissionBoundary permissions={[FREIGHT_OVERRUN_PERMISSIONS.read]} variant="list">
      <FreightOverrunListContent />
    </PermissionBoundary>
  );
}
