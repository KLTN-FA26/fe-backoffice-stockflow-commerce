"use client";

import Link from "next/link";

import {
  ADMIN_ROUTES,
  ORDER_DELIVERY_BATCH_PERMISSIONS,
  PRODUCER_PERMISSIONS,
  PRODUCTION_LABELS,
} from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { todayIso } from "@/lib/date-range";
import { formatNumber } from "@/lib/format";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { useProducerDirectory } from "@/lib/references/producer-options";

import {
  daysBetween,
  productionOrderLifecycle,
} from "@/features/production-order/detail-selectors";
import { useSalesOrderBatches } from "@/features/production-order/queries";
import {
  codeNameLabel,
  producerLabelOf,
  productionOrderTotals,
  receivingWarehouseCode,
  receivingWarehouseName,
} from "@/features/production-order/selectors";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { EMPTY_CELL } from "@/components/shared/column-helpers";
import { LifecycleSteps, ProfileFact, ProfileFrame } from "@/components/shared/ObjectPage";

import { FactSub as Sub, formatWindow, producerLabel, shortId } from "../parts";
import { actorLabel } from "./actor-label";
import { profileNoteRows, ProfileNotes } from "./ProfileNotes";

import type { ProductionOrder } from "@/features/production-order/types";

const L = PRODUCTION_LABELS.detail;
const OPEN = new Set(["DRAFT", "SENT", "ACCEPTED", "SAMPLE_PENDING", "IN_PRODUCTION"]);

/**
 * Khung hồ sơ (backoffice-erp-ui B11, docs 17 §4.3 bảng đầu đơn): vòng đời nằm ngang → 12 ô thông số (đơn bán, khách,
 * đợt giao, kho nhận · đơn vị, ngày cần, dự kiến, tiến độ nhập · duyệt mẫu, người lập, người gửi, bắt đầu sản xuất) →
 * ghi chú / lý do ở chân khung.
 */
export function GeneralCard({
  order,
  me,
}: {
  order: ProductionOrder;
  me: string | null | undefined;
}) {
  // Thiếu quyền đọc thì không gọi (403 làm tải lại quyền toàn app) — hiện mã rút gọn thay tên
  const can = usePermissionChecker();
  // §C-G G-2 (QUYET-DINH B6): BE bỏ đơn vị sản xuất + ghi chú nhận đơn với người không có `production-dispatch:READ` →
  // ô đó ẩn hẳn (không hiện "—", không tra danh mục). Có đơn vị thì tra danh mục để lấy người liên hệ.
  const producerId = order.producerId;
  const producers = useProducerDirectory(can(PRODUCER_PERMISSIONS.read) && !!producerId);
  const batches = useSalesOrderBatches(
    order.salesOrderId,
    can(ORDER_DELIVERY_BATCH_PERMISSIONS.read),
  );
  const batch = batches.data?.batches.find((b) => b.batchId === order.deliveryBatchId);
  const producer = producerId ? producers.byId(producerId) : undefined;
  const contact = [producer?.contactName, producer?.contactPhone ?? producer?.email]
    .filter(Boolean)
    .join(" · ");
  const lifecycle = productionOrderLifecycle(order);
  const totals = productionOrderTotals(order);
  const pct = totals.cartons ? Math.round((totals.receivedCartons / totals.cartons) * 100) : 0;
  const open = OPEN.has(order.status);
  const left = daysBetween(todayIso(), order.needByDate);
  const late = order.expectedCompletionDate
    ? daysBetween(order.needByDate, order.expectedCompletionDate)
    : 0;
  const notes = profileNoteRows(order, me);
  const windowText = batch && formatWindow(batch.windowStart, batch.windowEnd);

  return (
    <ProfileFrame
      label={L.profile}
      head={<LifecycleSteps label={L.lifecycle} {...lifecycle} />}
      footer={notes.length > 0 && <ProfileNotes rows={notes} />}
    >
      <ProfileFact label={L.salesOrder}>
        <Link
          href={ADMIN_ROUTES.orders.detail(order.salesOrderId)}
          className="text-accent-text font-[family-name:var(--font-mono)] hover:underline"
        >
          {order.salesOrderNumber ?? batches.data?.orderNumber ?? shortId(order.salesOrderId)}
        </Link>
      </ProfileFact>
      <ProfileFact label={L.customer} title={order.customerName ?? undefined}>
        {order.customerId ? (
          <CustomerName id={order.customerId} name={order.customerName} code={order.customerCode} />
        ) : (
          EMPTY_CELL
        )}
      </ProfileFact>
      <ProfileFact label={L.deliveryBatch} title={windowText ?? undefined}>
        {batch ? `${PRODUCTION_LABELS.drawUp.batch} ${batch.seq}` : EMPTY_CELL}
        {windowText && <Sub>{windowText}</Sub>}
      </ProfileFact>
      <ProfileFact label={L.warehouse}>
        {codeNameLabel(receivingWarehouseCode(order), receivingWarehouseName(order)) ??
          shortId(order.receivingWarehouseId)}
      </ProfileFact>
      {producerId && (
        <ProfileFact label={L.producer} title={contact || undefined}>
          {producerLabelOf(order) ?? producerLabel(producer, producerId)}
          {/* HOP-DONG-API 18/12 §8.4: đơn vị sản xuất của phương án đã khoá, không đổi ở đây */}
          {order.fromRoute && <Sub>{L.producerFromRoute}</Sub>}
          {contact && <Sub>{contact}</Sub>}
        </ProfileFact>
      )}
      <ProfileFact label={L.needBy}>
        <span className="tabular-nums">{formatDate(order.needByDate)}</span>
        {open && <Sub>{L.daysLeft(left)}</Sub>}
      </ProfileFact>
      <ProfileFact label={L.expected}>
        <span className="tabular-nums">
          {order.expectedCompletionDate ? formatDate(order.expectedCompletionDate) : EMPTY_CELL}
        </span>
        {open && late > 0 && (
          <span className="text-warning-ink block text-xs">{L.expectedLate(late)}</span>
        )}
      </ProfileFact>
      <ProfileFact label={L.progress}>
        <span className="tabular-nums">
          {L.progressValue(formatNumber(totals.receivedCartons), formatNumber(totals.cartons), pct)}
        </span>
        <span aria-hidden className="bg-bg-muted mt-1.5 block h-1 overflow-hidden rounded-full">
          <span className="bg-dot-positive block h-full" style={{ width: `${pct}%` }} />
        </span>
      </ProfileFact>
      <ProfileFact label={L.sample}>
        {order.sampleApprovalRequired ? L.sampleOn : L.sampleOff}
        {order.sampleRequiredByDefault && <Sub>{L.sampleDefaultHint}</Sub>}
      </ProfileFact>
      <ProfileFact label={L.drawnUpBy}>
        {actorLabel(order.drawnUpBy, me, order.drawnUpByName)}
      </ProfileFact>
      <ProfileFact label={L.sentBy}>
        {order.sentBy ? actorLabel(order.sentBy, me, order.sentByName) : EMPTY_CELL}
        {order.sentAt && <Sub>{formatDateTime(order.sentAt)}</Sub>}
      </ProfileFact>
      <ProfileFact label={L.productionStartedAt}>
        <span className="tabular-nums">
          {order.productionStartedAt ? formatDateTime(order.productionStartedAt) : EMPTY_CELL}
        </span>
      </ProfileFact>
    </ProfileFrame>
  );
}
