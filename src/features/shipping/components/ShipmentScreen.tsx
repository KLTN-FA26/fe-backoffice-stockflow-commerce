"use client";

import { useState } from "react";

import { SHIPMENT_PERMISSIONS } from "@/constants";
import { useCan } from "@/lib/auth";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import {
  canCorrectOutcome,
  canRecordOnBehalf,
  noOutcomeReason,
} from "@/features/shipping/shipment-lifecycle";
import { useShipment } from "@/features/shipping/queries";
import { Alert } from "@/components/shared/Alert";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { RefetchErrorNotice } from "./primitives";
import { DeliveryRecordDialog } from "./delivery-record/DeliveryRecordDialog";
import { OutcomeCorrectionDialog } from "./outcome-correction/OutcomeCorrectionDialog";
import { DeliveryRecordCard } from "./shipment/DeliveryRecordCard";
import { OutcomeCorrectionHistory } from "./shipment/OutcomeCorrectionHistory";
import { ShipmentActions } from "./shipment/ShipmentActions";
import { ShipmentDetails } from "./shipment/ShipmentDetails";
import { ShipmentInfoCard } from "./shipment/ShipmentInfoCard";
import { ShipmentPodFiles } from "./shipment/ShipmentPodFiles";
import { ShippingLoadError } from "./ShippingLoadError";
import { ShippingPermissionGate } from "./ShippingPermissionGate";
import { useShippingActor } from "./useShippingActor";

function ShipmentBody({ id }: { id: string }) {
  const canRead = useCan(SHIPMENT_PERMISSIONS.read);
  const actor = useShippingActor();
  const query = useShipment(id, { enabled: canRead });
  const [recording, setRecording] = useState(false);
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
  const canRecord = canRecordOnBehalf(shipment, actor);
  const canCorrect = canCorrectOutcome(shipment, actor);

  const noActionsReason = !canRecord && !canCorrect ? noOutcomeReason(shipment, actor) : null;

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
            canRecord={canRecord}
            canCorrect={canCorrect}
            onRecord={() => setRecording(true)}
            onCorrect={() => setCorrecting(true)}
          />
        }
      />
      <div className="space-y-5">
        {/* P5: kết quả tài xế ghi / Quản lý kho nhập thay, kèm từng thùng (docs 09 §4.3, BR-50, BR-52); P6: kết quả hiện hành
            sau các lần sửa làm tiêu đề */}
        {data.deliveryRecord && <DeliveryRecordCard data={data} record={data.deliveryRecord} />}
        {/* P6: các lần Quản lý kho sửa kết quả, cạnh bản ghi của tài xế (bản ghi đó không đổi — docs 09 §4.3 bước 10) */}
        <OutcomeCorrectionHistory shipmentId={shipment.shipmentId} corrections={data.corrections} />
        <ShipmentDetails data={data} />
        {/* Biên bản ký nhận kiểu cũ (lô giao trước P5, không có bản ghi giao): chỉ khi lô đã giao thành công. Lô có bản ghi
            giao thì POD nằm trong khối "Kết quả giao". */}
        {shipment.status === "DELIVERED" && !data.deliveryRecord && (
          <ShipmentPodFiles shipment={shipment} />
        )}
      </div>
      {recording && canRecord && (
        <DeliveryRecordDialog data={data} onClose={() => setRecording(false)} />
      )}
      {correcting && canCorrect && (
        <OutcomeCorrectionDialog data={data} onClose={() => setCorrecting(false)} />
      )}
    </div>
  );
}

/** Chi tiết lô giao (BE `GET /fulfillment/shipments/{id}`): kiện, lịch sử, kết quả giao từng thùng, nhập thay kết quả giao, biên bản giao nhận (POD). */
export function ShipmentScreen({ id }: { id: string }) {
  return (
    <ShippingPermissionGate permissions={[SHIPMENT_PERMISSIONS.viewPage]}>
      <ShipmentBody id={id} />
    </ShippingPermissionGate>
  );
}
