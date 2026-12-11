"use client";

import { useState } from "react";

import { LOAD_STATUS, UI_LABELS } from "@/constants";
import { hasLoadAction } from "@/features/shipping/lifecycle";
import { findShipmentByCode } from "@/features/shipping/selectors";
import { EmptyState } from "@/components/shared/EmptyState";

import { RemoveShipmentDialog } from "./RemoveShipmentDialog";
import { ShipmentCard } from "./ShipmentCard";

import type { HandoverRefusal } from "@/features/shipping/errors";
import type { AllowedLoadAction } from "@/features/shipping/lifecycle";
import type { Load } from "@/features/shipping/types";

const L = UI_LABELS.shipping.load;

interface LoadShipmentsProps {
  load: Load;
  actions: readonly AllowedLoadAction[];
  refusal: HandoverRefusal | null;
  onDismissRefusal: () => void;
}

/**
 * Các lô trên biên bản của xe (docs 09 §4.2 bước 8): kiện của từng lô, phiếu xuất kho của đơn, "Gỡ lô khỏi xe" (đã phân xe, trước
 * bàn giao — BR-40) và lô nào đang chặn bàn giao. Danh sách lô do kế hoạch xếp xe quyết định nên không thêm lô tay.
 */
export function LoadShipments({ load, actions, refusal, onDismissRefusal }: LoadShipmentsProps) {
  const [removing, setRemoving] = useState<string | null>(null);
  const canRemove = !!hasLoadAction(actions, "removeShipments");
  // Phiếu xuất kho chỉ có khi đã có bộ chứng từ của chuyến: đã phân xe, đang xếp (cũ), đã bàn giao hoặc đã về kho
  const showVoucher =
    load.status === LOAD_STATUS.ASSIGNED ||
    load.status === LOAD_STATUS.LOADING ||
    load.status === LOAD_STATUS.DISPATCHED ||
    load.status === LOAD_STATUS.COMPLETED;
  // Lô bị chỉ mặt đã rời chuyến (tải lại) → không còn gì để đánh dấu
  const activeRefusal =
    refusal?.shipmentCode && findShipmentByCode(load, refusal.shipmentCode) ? refusal : null;
  const target = load.shipments.find((shipment) => shipment.shipmentId === removing);

  return (
    <section aria-label={L.shipmentsTitle} className="space-y-3">
      <h2 className="text-ink-primary text-[0.9375rem] font-semibold">
        {L.shipmentsTitle} ({load.shipments.length})
      </h2>
      {load.shipments.length === 0 && <EmptyState title={L.noShipments} description="" />}
      {load.shipments.map((shipment) => (
        <ShipmentCard
          key={shipment.shipmentId}
          loadId={load.loadId}
          loadCode={load.code}
          shipment={shipment}
          ridesWithCodes={load.shipments
            .filter((other) => shipment.ridesWithShipmentIds.includes(other.shipmentId))
            .map((other) => other.code)}
          refusal={activeRefusal?.shipmentCode === shipment.code ? activeRefusal : null}
          showVoucher={showVoucher}
          onRemove={canRemove ? () => setRemoving(shipment.shipmentId) : undefined}
          onDismissRefusal={onDismissRefusal}
        />
      ))}
      {target && (
        <RemoveShipmentDialog load={load} shipment={target} onClose={() => setRemoving(null)} />
      )}
    </section>
  );
}
