"use client";

import Link from "next/link";

import {
  ADMIN_ROUTES,
  ORDER_DELIVERY_FAILURE_LABELS,
  PACK_SHIPMENT_STATUS_DISPLAY,
  UI_LABELS,
} from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { STATUS_LABEL_VI } from "@/lib/domain/status-map";
import { useWarehouseDirectory } from "@/lib/references/warehouse-options";
import { shipmentLifecycle } from "@/features/shipping/shipment-lifecycle";
import { warehouseRefLabel } from "@/features/shipping/selectors";
import {
  LifecycleSteps,
  ObjectHeader,
  ProfileFact,
  ProfileFrame,
} from "@/components/shared/ObjectPage";
import { StatusDot } from "@/components/shared/StatusDot";

import { MONO } from "../primitives";

import type { ReactNode } from "react";
import type { Shipment } from "@/features/shipping/types";

const L = UI_LABELS.shipping.shipment;
const F = UI_LABELS.shipping.field;
const dt = (iso: string | null | undefined) => (iso ? formatDateTime(iso) : "—");
const stepLabel = (status: keyof typeof PACK_SHIPMENT_STATUS_DISPLAY) =>
  STATUS_LABEL_VI[PACK_SHIPMENT_STATUS_DISPLAY[status]] ?? status;

function failureLabel(reason: string): string {
  return reason in ORDER_DELIVERY_FAILURE_LABELS
    ? ORDER_DELIVERY_FAILURE_LABELS[reason as keyof typeof ORDER_DELIVERY_FAILURE_LABELS]
    : reason;
}

/**
 * Đầu trang chi tiết lô giao (object page ERP — backoffice-erp-ui B10–B11): mã lô + trạng thái + thao tác (`actions`),
 * khung hồ sơ gồm vòng đời "Sẵn sàng xuất → Đã bàn giao → Đã giao" và tám ô thông tin; lý do thất bại / ghi chú nằm ở
 * chân khung. Kho tra từ mã + tên BE trả cạnh lô, thiếu thì tra danh mục kho; hãng là hãng của xe chở lô.
 */
export function ShipmentInfoCard({
  data,
  actions,
}: {
  data: Shipment;
  /** Thao tác của lô (`ShipmentActions`) — bên phải đầu trang. */
  actions?: ReactNode;
}) {
  const { shipment } = data;
  const { data: warehouses } = useWarehouseDirectory();
  const directory = warehouses?.find((w) => w.warehouseId === shipment.warehouseId);
  const warehouse =
    warehouseRefLabel(shipment) ??
    (directory
      ? warehouseRefLabel({ warehouseCode: directory.code, warehouseName: directory.name })
      : null) ??
    "—";
  const { steps, current } = shipmentLifecycle(shipment.status);
  const hasFooter =
    shipment.failureReason || data.failureNote || data.partialNote || shipment.wholeOrderHandover;
  return (
    <>
      <ObjectHeader
        name={shipment.code}
        statusInline
        status={
          <StatusDot
            domain="shipment"
            status={PACK_SHIPMENT_STATUS_DISPLAY[shipment.status]}
            size="sm"
            withIcon
          />
        }
        actions={actions}
      />
      <ProfileFrame
        label={L.profile}
        head={<LifecycleSteps label={L.lifecycle} steps={steps.map(stepLabel)} current={current} />}
        footer={
          hasFooter ? (
            <div className="space-y-1 text-[0.8125rem]">
              {shipment.failureReason && (
                <p className="text-ink-primary">
                  <span className="text-ink-secondary">{L.failureReason}: </span>
                  {failureLabel(shipment.failureReason)}
                </p>
              )}
              {data.failureNote && (
                <p className="text-ink-secondary">
                  {L.failureNote}: {data.failureNote}
                </p>
              )}
              {data.partialNote && (
                <p className="text-ink-secondary">
                  {L.partialNote}: {data.partialNote}
                </p>
              )}
              {shipment.wholeOrderHandover && (
                <p className="text-ink-tertiary text-xs">{L.wholeOrder}</p>
              )}
            </div>
          ) : undefined
        }
      >
        <ProfileFact label={L.code}>
          <span className={MONO}>{shipment.code}</span>
        </ProfileFact>
        <ProfileFact label={L.order}>
          {/* Thiếu số đơn (BE cũ) → "—", không hiện id kỹ thuật (backoffice-erp-ui 17b) */}
          {shipment.orderNumber ? (
            <Link
              href={ADMIN_ROUTES.orders.detail(shipment.orderId)}
              className={`text-accent-text hover:underline ${MONO}`}
            >
              {shipment.orderNumber}
            </Link>
          ) : (
            "—"
          )}
        </ProfileFact>
        <ProfileFact label={F.warehouse}>{warehouse}</ProfileFact>
        <ProfileFact label={L.carrierCard}>{shipment.carrierName ?? F.carrierNone}</ProfileFact>
        <ProfileFact label={L.onLoad}>
          {shipment.loadId && shipment.loadCode ? (
            <Link
              href={ADMIN_ROUTES.loads.detail(shipment.loadId)}
              className={`text-accent-text hover:underline ${MONO}`}
            >
              {shipment.loadCode}
            </Link>
          ) : (
            "—"
          )}
        </ProfileFact>
        <ProfileFact label={L.readyAt}>{dt(shipment.readyAt)}</ProfileFact>
        <ProfileFact label={L.handedOverAt}>{dt(shipment.handedOverAt)}</ProfileFact>
        <ProfileFact label={L.outcomeAt}>{dt(shipment.outcomeAt)}</ProfileFact>
      </ProfileFrame>
    </>
  );
}
