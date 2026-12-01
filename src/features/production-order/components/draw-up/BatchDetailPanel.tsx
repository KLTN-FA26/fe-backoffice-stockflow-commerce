"use client";

import Link from "next/link";

import {
  ADMIN_ROUTES,
  DESIGN_SNAPSHOT_PERMISSIONS,
  ORDER_DELIVERY_BATCH_PERMISSIONS,
  ORDER_PERMISSIONS,
  ORDER_SHIPPING_WAREHOUSE_LABELS,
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
import { SalesOrderProductionOrders } from "./SalesOrderProductionOrders";

import type { ReactNode } from "react";
import type { ShortDeliveryBatch } from "@/features/production-order/schedule-schemas";

const L = PRODUCTION_LABELS.drawUp;

function Section({
  id,
  title,
  hint,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2" aria-labelledby={id}>
      <div>
        <h3 id={id} className="text-ink-primary text-sm font-semibold">
          {title}
        </h3>
        {hint && <p className="text-ink-secondary text-xs">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/**
 * Chi tiết MỘT đợt giao còn thiếu và lập Đơn sản xuất cho đợt đó (docs 17 §4.3 bước 6, §4.12 bước 47): đơn bán, khách,
 * cửa sổ giao hiệu lực, từng dòng cần / đã giữ / đang sản xuất / còn thiếu, các Đơn sản xuất đã lập của đơn bán — rồi
 * chọn đơn vị sản xuất. BE tự điền dòng thiếu, kho nhận = kho xuất, ngày cần hàng = đầu cửa sổ giao (BR-26), cờ duyệt
 * mẫu (BR-24). Không đọc được lịch giao / danh sách đơn → vẫn lập được, chỉ thiếu phần tham khảo.
 */
export function BatchDetailPanel({
  batch,
  onClose,
}: {
  batch: ShortDeliveryBatch;
  onClose: () => void;
}) {
  const can = usePermissionChecker();
  const canDrawUp = can(PRODUCTION_ORDER_PERMISSIONS.create);
  const schedule = useSalesOrderBatches(
    batch.salesOrderId,
    can(ORDER_DELIVERY_BATCH_PERMISSIONS.read),
  );
  const batches = schedule.data?.batches ?? [];
  const current = batches.find((item) => item.seq === batch.seq);
  const rows = batchLineBreakdown(batch, current?.lines);
  const seqOf = (batchId: string) => batches.find((item) => item.batchId === batchId)?.seq;
  // Hàng in là hàng nào: thiết kế của từng dòng đơn bán (cần đọc được đơn bán; xem ảnh cần design-snapshots:READ)
  const orderLines = useSalesOrderLines(batch.salesOrderId, can(ORDER_PERMISSIONS.read));
  const designs = new Map((orderLines.data?.lines ?? []).map((line) => [line.lineId, line]));

  return (
    <SlideOverPanel
      open
      onClose={onClose}
      size="xl"
      monoTitle
      title={L.panelTitle(batch.orderNumber, batch.seq)}
      subtitle={L.dialogDescription(batch.orderNumber, batch.seq)}
    >
      <div className="flex flex-col gap-6">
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
            {batch.customerId ? <CustomerName id={batch.customerId} /> : "—"}
          </Fact>
          <Fact label={L.window}>
            {formatWindow(
              current?.windowStart ?? batch.windowStart,
              current?.windowEnd ?? batch.windowEnd,
            )}
          </Fact>
          <Fact label={L.warehouse} mono>
            {/* Có kho mà BE chưa kèm mã → "—", không hiện id (backoffice-erp-ui B17b) */}
            {batch.shippingWarehouseCode ??
              (batch.shippingWarehouseId ? "—" : ORDER_SHIPPING_WAREHOUSE_LABELS.card.none)}
          </Fact>
        </FactGrid>
        {batch.alerts.length > 0 && <DelayFlags flags={sortFlags(batch.alerts)} />}

        <Section id="batch-lines" title={L.linesTitle} hint={L.linesHint}>
          {schedule.isError && <Alert tone="info">{L.coverageUnavailable}</Alert>}
          <BatchLinesTable
            rows={rows}
            withCoverage={Boolean(current?.lines.length)}
            designOf={orderLines.data ? (id) => designs.get(id) : undefined}
            onRefreshPreview={() => void orderLines.refetch()}
            previewCustomerId={
              can(DESIGN_SNAPSHOT_PERMISSIONS.read) ? (batch.customerId ?? null) : null
            }
          />
        </Section>

        <Section id="batch-production-orders" title={L.existingTitle}>
          <SalesOrderProductionOrders
            salesOrderId={batch.salesOrderId}
            enabled={can(PRODUCTION_ORDER_PERMISSIONS.read)}
            seqOf={seqOf}
          />
        </Section>

        {canDrawUp && <DrawUpForm batch={batch} onClose={onClose} />}
      </div>
    </SlideOverPanel>
  );
}
