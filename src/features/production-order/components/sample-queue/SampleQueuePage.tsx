"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";

import {
  ADMIN_ROUTES,
  PRODUCTION_LABELS,
  PRODUCTION_ORDER_PERMISSIONS,
  SAMPLE_QUEUE_ALL,
  SAMPLE_QUEUE_LABELS,
  SAMPLE_QUEUE_TABS,
} from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { isLongWait, sampleQueueAction } from "@/features/production-order/sample-queue-selectors";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { QueueRoundDialog } from "./QueueRoundDialog";
import { sampleQueueColumns } from "./sample-queue-columns";
import { SampleQueueToolbar } from "./SampleQueueToolbar";
import { useSampleQueueState } from "./useSampleQueueState";

import type { SampleQueueTab } from "@/constants";
import type { SampleQueueItem } from "@/features/production-order/sample-queue-schemas";

const Q = SAMPLE_QUEUE_LABELS;
const ID_PREFIX = "production-sample-queue";

function QueueContent() {
  const router = useRouter();
  const can = usePermissionChecker();
  const canRead = can(PRODUCTION_ORDER_PERMISSIONS.read);
  const state = useSampleQueueState(canRead);
  const [acting, setActing] = useState<SampleQueueItem | null>(null);
  const action = acting ? sampleQueueAction(acting) : null;
  const columns = sampleQueueColumns({
    canUpdate: can(PRODUCTION_ORDER_PERMISSIONS.update),
    onAction: setActing,
    // Ngăn "Tất cả" trộn mọi trạng thái: cột cho biết mỗi đơn cần việc gì
    showState: state.state === SAMPLE_QUEUE_ALL,
  });

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{Q.pageTitle}</h1>
      <PageTabs<SampleQueueTab>
        className="mb-3"
        idPrefix={ID_PREFIX}
        ariaLabel={Q.tabsLabel}
        value={state.state}
        onChange={state.setState}
        tabs={SAMPLE_QUEUE_TABS.map((value) => ({
          value,
          label: Q.tabs[value],
          count: state.counts[value],
        }))}
      />
      <PageTabPanel idPrefix={ID_PREFIX} value={state.state}>
        <p className="text-ink-secondary mb-2 text-xs">{Q.tabHints[state.state]}</p>
        <SampleQueueToolbar state={state} />
        <ServerTableBody
          query={state.query}
          canRead={canRead}
          columns={columns}
          rowKey={(row) => row.productionOrderId}
          onRowClick={(row) =>
            router.push(ADMIN_ROUTES.productionOrders.samples(row.productionOrderId))
          }
          flagRow={isLongWait}
          noun={Q.noun}
          errorCopy={PRODUCTION_LABELS.order.errorCopy}
          hasFilters={state.hasFilters}
          onClearFilters={state.reset}
          empty={{
            icon: <Camera className="size-8" />,
            title: Q.emptyTitle[state.state],
            description:
              state.state === SAMPLE_QUEUE_ALL ? Q.emptyDescriptionAll : Q.emptyDescription,
          }}
          pageSize={state.paged.pageSize}
          onPageChange={state.paged.goToPage}
          onPageSizeChange={state.paged.changePageSize}
          stickyHeader
          emptyInTable
        />
      </PageTabPanel>
      {acting && action && (
        <QueueRoundDialog
          key={acting.productionOrderId}
          orderId={acting.productionOrderId}
          action={action}
          onClose={() => setActing(null)}
        />
      )}
    </div>
  );
}

/**
 * "Việc mẫu in" của Điều phối sản xuất (D137): "Tất cả" (mặc định) rồi các ngăn — Cần mở vòng (xưởng đã nhận đơn), Chờ khách duyệt (số ngày chờ,
 * quá `SAMPLE_QUEUE.longWaitDays` ngày tô vàng), Cần in lại (khách gửi trả SKU) — thứ tự dòng do BE quyết định.
 * Bấm dòng mở Đơn sản xuất ở tab mẫu; nút trên dòng mở vòng ngay. Xem chỉ cần `production-orders:READ` (như BE).
 */
export function SampleQueuePage() {
  return (
    // BE `ProductionSampleQueueController`: `production-orders:READ` only.
    <PermissionBoundary permissions={[PRODUCTION_ORDER_PERMISSIONS.read]} variant="list">
      <QueueContent />
    </PermissionBoundary>
  );
}
