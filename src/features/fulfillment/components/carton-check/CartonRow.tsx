"use client";

import Link from "next/link";

import { ADMIN_ROUTES, UI_LABELS } from "@/constants";
import { INVENTORY_ROUTES } from "@/constants/inventory";
import { formatDateTime } from "@/lib/format/date";
import { cartonPhase } from "@/features/fulfillment/carton-check-lifecycle";
import { StatusDot } from "@/components/shared/StatusDot";

import { LINK, MONO, formatMeasure } from "../primitives";
import { CartonRowActions, PINNED } from "./CartonRowActions";

import type { CartonRemovalReason } from "@/constants";
import type { CartonRowHandlers } from "./CartonRowActions";
import type { CartonActions } from "@/features/fulfillment/carton-check-lifecycle";
import type { Carton } from "@/features/fulfillment/carton-check-types";

const L = UI_LABELS.cartonCheck.cartons;
const TD = "px-2 py-2 text-[0.8125rem] align-top";
/** Mã (LPN, SKU, lô) luôn một dòng — không bẻ giữa chừng, bảng cuộn ngang thay vì ép mã xuống 3 dòng. */
const CODE_TD = `${TD} whitespace-nowrap`;

function sizeText(carton: Carton): string {
  if (carton.lengthCm == null || carton.widthCm == null || carton.heightCm == null) return "—";
  return L.sizeCell(
    formatMeasure(carton.lengthCm, 2),
    formatMeasure(carton.widthCm, 2),
    formatMeasure(carton.heightCm, 2),
  );
}

function weightText(carton: Carton): string {
  if (carton.weightKg == null) return "—";
  return L.weightCell(formatMeasure(carton.weightKg), formatMeasure(carton.dimWeightKg ?? 0));
}

const REMOVAL_REASON = {
  DAMAGED: L.removedDamaged,
  ORDER_CANCELLED: L.removedOrderCancelled,
  REMAINDER_CLOSED: L.removedRemainderClosed,
} as const satisfies Record<CartonRemovalReason, string>;

/** Một thùng: LPN, SKU, số cái, trạng thái, nhãn (phiên bản), kích thước / khối lượng theo quy cách thùng và thao tác khả dụng. */
export function CartonRow({
  carton,
  actions,
  shipmentCode,
  handlers,
  columns,
}: {
  carton: Carton;
  actions: CartonActions;
  shipmentCode: string | undefined;
  handlers: CartonRowHandlers;
  /** Cột tuỳ chọn đang hiện (ẩn khi không thùng nào có dữ liệu) — xem `CartonsTable`. */
  columns: { size: boolean; weight: boolean; shipment: boolean };
}) {
  const phase = cartonPhase(carton);
  return (
    <tr className="border-border-default border-b last:border-b-0">
      <td className={`${CODE_TD} ${MONO}`}>
        <Link href={INVENTORY_ROUTES.carton(carton.lpn)} className={LINK}>
          {carton.lpn}
        </Link>
      </td>
      <td className={CODE_TD}>
        <Link href={ADMIN_ROUTES.inventoryItems.bySku(carton.sku)} className={`${LINK} ${MONO}`}>
          {carton.sku}
        </Link>
        {carton.lotNumber && (
          <Link
            href={ADMIN_ROUTES.lots.byNumber(carton.lotNumber, carton.sku)}
            className={`${LINK} block w-fit text-xs ${MONO}`}
          >
            {L.lotLine(carton.lotNumber)}
          </Link>
        )}
      </td>
      <td className={`${TD} text-right ${MONO}`}>{carton.quantity}</td>
      <td className={TD}>
        <StatusDot
          domain="pack"
          status={carton.status}
          label={phase ? L.phase[phase] : undefined}
        />
        {carton.removalReason && (
          <span className="text-ink-tertiary mt-0.5 block text-xs">
            {REMOVAL_REASON[carton.removalReason]}
            {carton.removalNote && (
              <span title={L.removalNote(carton.removalNote)}> · {carton.removalNote}</span>
            )}
          </span>
        )}
      </td>
      <td className={`${CODE_TD} ${MONO}`}>
        {carton.labelBarcode ? (
          <span title={carton.labeledAt ? formatDateTime(carton.labeledAt) : undefined}>
            {carton.labelBarcode}
          </span>
        ) : (
          L.noLabel
        )}
      </td>
      {columns.size && (
        <td className={`${TD} text-ink-secondary whitespace-nowrap`}>
          {sizeText(carton)}
          {carton.labelVersion > 0 && !carton.rotatable && (
            <span className="text-warning ml-1 text-xs">{L.notRotatable}</span>
          )}
        </td>
      )}
      {columns.weight && (
        <td className={`${TD} text-ink-secondary whitespace-nowrap tabular-nums`}>
          {weightText(carton)}
        </td>
      )}
      {columns.shipment && (
        <td className={`${CODE_TD} text-ink-secondary ${MONO}`}>{shipmentCode ?? "—"}</td>
      )}
      <td className={`${TD} ${PINNED} bg-bg-surface`}>
        <CartonRowActions carton={carton} actions={actions} handlers={handlers} />
      </td>
    </tr>
  );
}
