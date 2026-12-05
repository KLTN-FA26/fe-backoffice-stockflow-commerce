"use client";

import {
  PRODUCER_PERMISSIONS,
  PRODUCTION_LABELS,
  PRODUCTION_ORDER_PERMISSIONS,
  PRODUCTION_SCHEDULE_PERMISSIONS,
  WAREHOUSE_PERMISSIONS,
} from "@/constants";
import { PRODUCTION_DISPATCH_PERMISSIONS } from "@/constants/permissions";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useProducerDirectory } from "@/lib/references/producer-options";
import { useWarehouseDirectory } from "@/lib/references/warehouse-options";

import { useProductionSchedule } from "@/features/production-order/queries";
import {
  filterScheduledOrders,
  filterShortBatches,
  isDrawableBatch,
} from "@/features/production-order/schedule-selectors";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { Alert } from "@/components/shared/Alert";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { RefetchBar } from "@/components/shared/RefetchBar";

import { BatchDetailPanel } from "../draw-up/BatchDetailPanel";
import { ProductionOrderListContent } from "../ProductionOrderList";
import { ScheduleEmpty } from "./ScheduleEmpty";
import { scheduleFilterOptions, scheduleHeaderFilters } from "./ScheduleHeaderFilters";
import { ScheduleSections, ScheduleTabBar } from "./ScheduleSections";
import { ScheduleToolbar } from "./ScheduleToolbar";
import { useDrawUpLink } from "./useDrawUpLink";
import { useScheduleColumns } from "./useScheduleColumns";
import { useScheduleFilters } from "./useScheduleFilters";
import { useScheduleTab } from "./useScheduleTab";

const L = PRODUCTION_LABELS.schedule;

function ScheduleContent() {
  const can = usePermissionChecker();
  const canRead = can(PRODUCTION_SCHEDULE_PERMISSIONS.read);
  // Đơn vị sản xuất là thông tin nội bộ (§C-G G-2, QUYET-DINH B6): chỉ người có `production-dispatch:READ` thấy cột và
  // lọc theo đơn vị — BE bỏ trường với người khác và trả 403 cho `producerId`. UI-only — BE kiểm lại.
  const canSeeProducer = can(PRODUCTION_DISPATCH_PERMISSIONS.read);
  const filters = useScheduleFilters(canSeeProducer);
  const columns = useScheduleColumns(canSeeProducer);
  const schedule = useProductionSchedule(filters.params, canRead);
  const producers = useProducerDirectory(canSeeProducer && can(PRODUCER_PERMISSIONS.read));
  const warehouses = useWarehouseDirectory(can(WAREHOUSE_PERMISSIONS.read));
  const canDrawUp = can(PRODUCTION_ORDER_PERMISSIONS.create);
  // Tab "Tất cả đơn sản xuất" (danh sách theo trạng thái, docs 17 §5.3) — cần `production-orders:READ`.
  const showAll = can(PRODUCTION_ORDER_PERMISSIONS.read);

  const data = schedule.data;
  // Thứ tự dòng do BE quyết định (mới sửa/tạo nhất trước, mọi tab) — FE không xếp lại.
  const orders = data ? filterScheduledOrders(data.productionOrders, filters.text) : [];
  const batches = data ? filterShortBatches(data.shortBatches, filters.text) : [];
  const drawUp = useDrawUpLink(data?.shortBatches, canDrawUp, batches.filter(isDrawableBatch));
  // Đếm theo dữ liệu BE trả về, không theo search chữ — gõ tìm không được làm nhảy tab mặc định. Lỗi tải → không
  // còn chờ dữ liệu nữa, chọn luôn tab mặc định thay vì giữ chỗ mãi.
  const { tab, setTab } = useScheduleTab(
    canDrawUp,
    schedule.isError ? 0 : data?.shortBatches.filter(isDrawableBatch).length,
    showAll,
  );

  if (!canRead) return <LoadErrorState inline error={null} kind="no-read" copy={L.errorCopy} />;
  const options = scheduleFilterOptions(
    producers.query.data,
    warehouses.data,
    filters.filters,
    canSeeProducer,
  );
  const headerFilters = scheduleHeaderFilters(filters, options);
  const empty = (title: string, description: string) => (
    <ScheduleEmpty
      filtered={filters.hasFilters}
      title={title}
      description={description}
      onClearFilters={filters.reset}
    />
  );
  const tabBar = (
    <ScheduleTabBar
      tab={tab}
      onTabChange={setTab}
      counts={data && { batches: batches.filter(isDrawableBatch).length, orders: orders.length }}
      showAll={showAll}
    />
  );
  if (tab === "all")
    return (
      <>
        {tabBar}
        <ProductionOrderListContent embedded />
      </>
    );
  return (
    <>
      {tabBar}
      <ScheduleToolbar
        state={filters}
        columns={tab === "orders" ? columns : undefined}
        {...options}
      />
      <div className="flex flex-col gap-3">
        {filters.rangeInvalid && <Alert tone="danger">{L.rangeInvalid}</Alert>}
        {schedule.isError ? (
          <LoadErrorState
            inline
            error={schedule.error}
            copy={L.errorCopy}
            onRetry={() => void schedule.refetch()}
          />
        ) : !data || tab === null ? (
          <PageSkeleton variant="list" />
        ) : (
          <>
            {data.truncated && <Alert tone="warning">{PRODUCTION_LABELS.drawUp.truncated}</Alert>}
            <div>
              {/* Thanh tải lại nằm trong khoảng 12px phía trên bảng — không tự chiếm thêm một khoảng */}
              <RefetchBar active={schedule.isFetching} label={L.pageTitle} className="-mt-0.5" />
              <ScheduleSections
                tab={tab}
                orders={orders}
                batches={batches}
                headerFilters={headerFilters}
                empty={empty}
                onOpenBatch={drawUp.pick}
                visibleColumns={columns.visible}
              />
            </div>
          </>
        )}
      </div>
      {drawUp.open && (
        // key: đổi đợt → dựng lại panel (form, lỗi của đợt trước không mang sang)
        <BatchDetailPanel key={drawUp.open.deliveryBatchId} batch={drawUp.open} {...drawUp.panel} />
      )}
    </>
  );
}

/**
 * Trang Đơn sản xuất có lịch (docs 17 §4.12 bước 47): tab đợt giao còn thiếu chưa có Đơn sản xuất phủ — nơi Điều phối
 * sản xuất bắt đầu lập; tab Đơn sản xuất đang mở theo ngày cần hàng kèm cờ trễ; tab tất cả (§5.3, khi có
 * `production-orders:READ`). Không lập kế hoạch năng lực xưởng.
 * Xem cần `production-schedule:READ` (Quản lý kho chỉ thấy kho mình — BE lọc).
 */
export function ProductionSchedule() {
  return (
    <PermissionBoundary permissions={[PRODUCTION_SCHEDULE_PERMISSIONS.viewPage]} variant="list">
      <div className="surface-soft">
        <h1 className="sr-only">{L.pageTitle}</h1>
        <ScheduleContent />
      </div>
    </PermissionBoundary>
  );
}
