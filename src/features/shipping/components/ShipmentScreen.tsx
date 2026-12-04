"use client";

import { useState } from "react";

import { SHIPMENT_PERMISSIONS } from "@/constants";
import { useCan } from "@/lib/auth";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import {
  allowedOutcomes,
  canCorrectOutcome,
  noOutcomeReason,
} from "@/features/shipping/shipment-lifecycle";
import { useShipment } from "@/features/shipping/queries";
import { Alert } from "@/components/shared/Alert";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { RefetchErrorNotice } from "./primitives";
import { CorrectionDialog } from "./shipment/CorrectionDialog";
import { OutcomeDialog } from "./shipment/OutcomeDialog";
import { ShipmentActions } from "./shipment/ShipmentActions";
import { ShipmentDetails } from "./shipment/ShipmentDetails";
import { ShipmentInfoCard } from "./shipment/ShipmentInfoCard";
import { ShipmentPodFiles } from "./shipment/ShipmentPodFiles";
import { ShippingLoadError } from "./ShippingLoadError";
import { ShippingPermissionGate } from "./ShippingPermissionGate";
import { useShippingActor } from "./useShippingActor";

import type { DeliveryOutcome } from "@/constants";

function ShipmentBody({ id }: { id: string }) {
  const canRead = useCan(SHIPMENT_PERMISSIONS.read);
  const actor = useShippingActor();
  const query = useShipment(id, { enabled: canRead });
  const [outcome, setOutcome] = useState<DeliveryOutcome | null>(null);
  const [correcting, setCorrecting] = useState(false);
  useBreadcrumbLabel(id, query.data?.shipment.code);

  if (!canRead) return <ShippingLoadError error={null} kind="no-read" />;
  if (query.isPending) {
    // Mất mạng khi chưa có dữ liệu → báo mạng, không skeleton mãi
    if (query.fetchStatus === "paused") {
      return <ShippingLoadError error={null} kind="network" onRetry={() => void query.refetch()} />;
    }
    return <PageSkeleton variant="detail" />;
  }
  const data = query.data;
  if (!data) return <ShippingLoadError error={query.error} onRetry={() => void query.refetch()} />;
  const { shipment } = data;
  const outcomes = allowedOutcomes(shipment, actor);
  const canCorrect = canCorrectOutcome(shipment, actor);

  const noActionsReason =
    outcomes.length === 0 && !canCorrect ? noOutcomeReason(shipment, actor) : null;

  return (
    // Object page ERP (backoffice-erp-ui B10–B11): đầu trang (mã lô + trạng thái + thao tác) → khung hồ sơ với vòng đời →
    // kiện trong lô → lịch sử thu gọn → biên bản ký nhận (chỉ khi lô đã giao).
    <div className="surface-soft surface-compact">
      {query.isError && <RefetchErrorNotice onRetry={() => void query.refetch()} />}
      {noActionsReason && (
        <Alert tone="info" className="mb-4">
          {noActionsReason}
        </Alert>
      )}
      <ShipmentInfoCard
        data={data}
        actions={
          <ShipmentActions
            data={data}
            outcomes={outcomes}
            canCorrect={canCorrect}
            onOutcome={setOutcome}
            onCorrect={() => setCorrecting(true)}
          />
        }
      />
      <div className="space-y-5">
        <ShipmentDetails data={data} />
        {/* Biên bản ký nhận chỉ có nghĩa khi lô đã giao thành công — chưa giao thì ẩn cả khối */}
        {shipment.status === "DELIVERED" && <ShipmentPodFiles shipment={shipment} />}
      </div>
      {outcome && outcomes.includes(outcome) && (
        <OutcomeDialog data={data} outcome={outcome} onClose={() => setOutcome(null)} />
      )}
      {correcting && canCorrect && (
        <CorrectionDialog data={data} onClose={() => setCorrecting(false)} />
      )}
    </div>
  );
}

/** Chi tiết lô giao (BE `GET /fulfillment/shipments/{id}`): kiện, lịch sử, ghi nhận kết quả giao, biên bản giao nhận (POD). */
export function ShipmentScreen({ id }: { id: string }) {
  return (
    <ShippingPermissionGate permissions={[SHIPMENT_PERMISSIONS.viewPage]}>
      <ShipmentBody id={id} />
    </ShippingPermissionGate>
  );
}
