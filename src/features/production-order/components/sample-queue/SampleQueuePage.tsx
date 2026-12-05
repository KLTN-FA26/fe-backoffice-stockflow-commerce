"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";

import {
  ADMIN_ROUTES,
  PRODUCER_PERMISSIONS,
  PRODUCTION_LABELS,
  PRODUCTION_ORDER_PERMISSIONS,
  SAMPLE_QUEUE_ALL,
  SAMPLE_QUEUE_LABELS,
  SAMPLE_QUEUE_TABS,
} from "@/constants";
import { PRODUCTION_DISPATCH_PERMISSIONS } from "@/constants/permissions";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useProducerDirectory } from "@/lib/references/producer-options";

import { isLongWait, sampleQueueAction } from "@/features/production-order/sample-queue-selectors";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { QueueRoundDialog } from "./QueueRoundDialog";
import { sampleQueueColumns } from "./sample-queue-columns";
import { SampleQueueToolbar } from "./SampleQueueToolbar";
import { useSampleQueueState } from "./useSampleQueueState";

import type { SampleQueueTab } from "@/constants";
import type { HeaderFilterOption } from "@/components/shared/ColumnHeaderFilter";
import type { SampleQueueItem } from "@/features/production-order/sample-queue-schemas";

const Q = SAMPLE_QUEUE_LABELS;
const ID_PREFIX = "production-sample-queue";

/** Danh mục đơn vị + đơn vị đang có trên trang (danh mục chưa tải / không đọc được vẫn lọc được). */
function producerOptions(
  directory: readonly { id: string; code: string; name: string }[] | undefined,
  rows: readonly SampleQueueItem[],
): HeaderFilterOption[] {
  const options = new Map<string, string>();
  for (const p of directory ?? []) options.set(p.id, `${p.code} · ${p.name}`);
  for (const row of rows)
    if (row.producerId && !options.has(row.producerId))
      options.set(row.producerId, row.producerName ?? row.producerId);
  return [...options].map(([value, label]) => ({ value, label }));
}

function QueueContent() {
  const router = useRouter();
  const can = usePermissionChecker();
  const canRead = can(PRODUCTION_ORDER_PERMISSIONS.read);
  // Đơn vị sản xuất là thông tin nội bộ (QUYET-DINH B6): cột và lọc chỉ khi có `production-dispatch:READ` (UI-only)
  const canSeeProducer = can(PRODUCTION_DISPATCH_PERMISSIONS.read);
  const state = useSampleQueueState(canRead, canSeeProducer);
  const directory = useProducerDirectory(canSeeProducer && can(PRODUCER_PERMISSIONS.read));
  const [acting, setActing] = useState<SampleQueueItem | null>(null);
  const action = acting ? sampleQueueAction(acting) : null;
  const rows = state.query.data?.items ?? [];
  const columns = sampleQueueColumns({
    // BE sends the producer's name to more readers than the filter (goods-receipts:CREATE too): show what it sent.
    showProducer: canSeeProducer || rows.some((row) => !!row.producerName),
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
        <SampleQueueToolbar
          state={state}
          producers={canSeeProducer ? producerOptions(directory.query.data, rows) : null}
        />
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
 * "Việc mẫu in" của Điều phối sản xuất (D137): "Tất cả" (mặc định) rồi các ngăn — Cần mở vòng (đơn vị đã nhận đơn), Chờ khách duyệt (số ngày chờ,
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
