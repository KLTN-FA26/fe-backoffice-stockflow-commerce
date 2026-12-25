"use client";

import Link from "next/link";

import {
  ADMIN_ROUTES,
  DESIGN_SNAPSHOT_PERMISSIONS,
  ORDER_DELIVERY_BATCH_PERMISSIONS,
  ORDER_PERMISSIONS,
  PRODUCTION_LABELS,
  PRODUCTION_ORDER_PERMISSIONS,
} from "@/constants";
import { usePermissionChecker } from "@/lib/auth";

import { useSalesOrderBatches, useSalesOrderLines } from "@/features/production-order/queries";
import { batchLineBreakdown, sortFlags } from "@/features/production-order/schedule-selectors";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { DelayFlags } from "@/components/backoffice/DelayFlags";
import { Alert } from "@/components/shared/Alert";
import { Fact, FactGrid } from "@/components/shared/DetailPanel";
import { SlideOverPanel } from "@/components/shared/SlideOverPanel";

import { formatWindow } from "../parts";
import { BatchLinesTable } from "./BatchLinesTable";
import { DrawUpForm } from "./DrawUpForm";
import { DrawnNotice, QueueNav, Section } from "./panel-parts";
import { SalesOrderProductionOrders } from "./SalesOrderProductionOrders";
import { useWorkshopChoice } from "./useWorkshopChoice";
import { WorkshopSection } from "./WorkshopSection";

import type { ShortDeliveryBatch } from "@/features/production-order/schedule-schemas";
import type { BatchQueue, DrawnOrder } from "./panel-parts";
import type { ProductionOrder } from "@/features/production-order/types";

const L = PRODUCTION_LABELS.drawUp;

/**
 * Chi tiết MỘT đợt giao còn thiếu và lập Đơn sản xuất cho đợt đó (docs 17 §4.3 bước 6, §4.12 bước 47) — dạng object
 * page ERP trong panel: đầu panel (đơn · đợt, cờ trễ, chuyển đợt trước / sau), thông số, dòng cần sản xuất (ảnh + thiết kế
 * + số), chọn xưởng khi kho có nhiều xưởng, đơn sản xuất đã lập, thanh đáy cố định để lập. Không đọc được lịch giao /
 * đơn bán → vẫn lập được, chỉ thiếu phần tham khảo.
 */
export function BatchDetailPanel({
  batch,
  queue,
  lastDrawn,
  onClose,
  onDrawn,
}: {
  batch: ShortDeliveryBatch;
  queue?: BatchQueue;
  /** Đơn nháp vừa lập — báo ở đầu thân panel, kèm link mở. */
  lastDrawn?: DrawnOrder | null;
  onClose: () => void;
  onDrawn: (created: ProductionOrder, stillShort: boolean) => void;
}) {
  const can = usePermissionChecker();
  const canDrawUp = can(PRODUCTION_ORDER_PERMISSIONS.create);
  const choice = useWorkshopChoice(
    canDrawUp && batch.shippingWarehouseId
      ? { salesOrderId: batch.salesOrderId, batchSeq: batch.seq }
      : null,
  );
  const schedule = useSalesOrderBatches(
    batch.salesOrderId,
    can(ORDER_DELIVERY_BATCH_PERMISSIONS.read),
  );
  const current = schedule.data?.batches.find((item) => item.seq === batch.seq);
  const rows = batchLineBreakdown(batch, current?.lines);
  // Hàng in là hàng nào + tên khách: dòng của đơn bán (cần đọc được đơn bán; ảnh snapshot cần design-snapshots:READ)
  const order = useSalesOrderLines(batch.salesOrderId, can(ORDER_PERMISSIONS.read));
  const lines = new Map((order.data?.lines ?? []).map((line) => [line.lineId, line]));
  const lineOf = order.data ? (id: string) => lines.get(id) : undefined;
  const windowStart = current?.windowStart ?? batch.windowStart;
  const window = formatWindow(windowStart, current?.windowEnd ?? batch.windowEnd);

  return (
    <SlideOverPanel
      open
      onClose={onClose}
      size="xl"
      monoTitle
      title={L.panelTitle(batch.orderNumber, batch.seq)}
      subtitle={L.panelSummary(batch.shortCartons, window)}
      badge={
        <>
          {batch.alerts.length > 0 && <DelayFlags flags={sortFlags(batch.alerts)} />}
          {queue && <QueueNav queue={queue} />}
        </>
      }
      footer={
        canDrawUp && (
          <DrawUpForm
            batch={batch}
            choice={choice}
            unitsPerCartonOf={(id) => lines.get(id)?.unitsPerCarton}
            onClose={onClose}
            onDrawn={onDrawn}
          />
        )
      }
    >
      <div className="flex flex-col gap-6">
        {lastDrawn && <DrawnNotice drawn={lastDrawn} />}
        <FactGrid columns={4}>
          <Fact label={L.orderNumber} mono>
            <Link
              href={ADMIN_ROUTES.orders.detail(batch.salesOrderId)}
              className="text-accent-text hover:underline"
            >
              {batch.orderNumber}
            </Link>
          </Fact>
          <Fact label={L.customer}>
            {/* Tên khách BE kèm trên đơn bán — không cần quyền đọc danh mục khách */}
            {order.data?.customerName ??
              (batch.customerId ? <CustomerName id={batch.customerId} /> : "—")}
          </Fact>
          <Fact label={L.window}>{window}</Fact>
          {/* Mã kho mono; chưa chọn kho là chữ thường. Có kho mà BE chưa kèm mã → "—", không hiện id (B17b) */}
          <Fact label={L.warehouse} mono={Boolean(batch.shippingWarehouseCode)}>
            {batch.shippingWarehouseCode ?? (batch.shippingWarehouseId ? "—" : L.noWarehouse)}
          </Fact>
        </FactGrid>

        <Section id="batch-lines" title={`${L.linesTitle} (${rows.length})`} hint={L.linesHint}>
          {schedule.isError && <Alert tone="info">{L.coverageUnavailable}</Alert>}
          <BatchLinesTable
            rows={rows}
            withCoverage={Boolean(current?.lines.length)}
            lineOf={lineOf}
            onRefreshPreview={() => void order.refetch()}
            previewCustomerId={
              can(DESIGN_SNAPSHOT_PERMISSIONS.read) ? (batch.customerId ?? null) : null
            }
          />
        </Section>

        {canDrawUp && batch.shippingWarehouseId && <WorkshopSection choice={choice} />}

        <Section id="batch-production-orders" title={L.existingTitle}>
          <SalesOrderProductionOrders
            salesOrderId={batch.salesOrderId}
            enabled={can(PRODUCTION_ORDER_PERMISSIONS.read)}
          />
        </Section>
      </div>
    </SlideOverPanel>
  );
}
