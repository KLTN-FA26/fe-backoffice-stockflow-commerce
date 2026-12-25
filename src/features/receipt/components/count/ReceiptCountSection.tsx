"use client";

import { useEffect } from "react";

import { WAREHOUSE_LOCATION_PERMISSIONS, RECEIPT_COUNT_LABELS } from "@/constants";
import { useCan, usePermissionChecker } from "@/lib/auth";
import { useProductionOrderRef } from "@/lib/references/production-orders";
import { useWarehouseAreas } from "@/lib/references/warehouse-layout";
import { buildCountRows, countSignature } from "@/features/receipt/count-selectors";
import { receiptCountGate } from "@/features/receipt/lifecycle";
import { isHandoverReceipt } from "@/features/receipt/selectors";
import { Alert } from "@/components/shared/Alert";
import { DetailSection } from "@/components/shared/DetailSection";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { ReceiptCountForm } from "./ReceiptCountForm";

import type { GoodsReceipt } from "@/features/receipt/types";

const C = RECEIPT_COUNT_LABELS.count;

function CountBody({
  receipt,
  onDirtyChange,
  onFailedChange,
}: {
  receipt: GoodsReceipt;
  onDirtyChange: (dirty: boolean) => void;
  onFailedChange?: (failed: boolean) => void;
}) {
  // Phiếu bàn giao mang sẵn dòng cần đếm; chỉ phiếu kho tự lập phải đọc Đơn sản xuất
  const handedOver = isHandoverReceipt(receipt);
  const order = useProductionOrderRef(receipt.productionOrderId, !handedOver);
  const failed = !handedOver && !order.isLoading && !order.data;
  // Báo trang chi tiết: không dựng được form thì trang hiện lại bảng dòng đã lưu (chỗ duy nhất còn thấy số đã đếm)
  useEffect(() => onFailedChange?.(failed), [failed, onFailedChange]);
  const canReadLocations = useCan(WAREHOUSE_LOCATION_PERMISSIONS.read);
  const areas = useWarehouseAreas(receipt.warehouseId, canReadLocations);
  // Docs 03 §3 Input: khu nhận là Area `RECEIVING` của kho nhận
  const receiving = (areas.data ?? []).filter((area) => area.type === "RECEIVING");

  if (order.isLoading || areas.isLoading) return <Skeleton className="h-40 w-full" />;
  if (failed)
    return (
      <Alert tone="danger" title={C.loadError}>
        <Button type="button" variant="outline" size="sm" onClick={() => void order.refetch()}>
          {C.retry}
        </Button>
      </Alert>
    );
  const lines = order.data?.lines ?? [];
  const defaultLocation = receiving.length === 1 ? (receiving[0]?.locationCode ?? "") : "";

  return (
    <>
      {/* Danh sách khu rỗng vì thiếu quyền / lỗi tải ≠ kho chưa có khu nhận — báo đúng nguyên nhân */}
      {!canReadLocations ? (
        <Alert tone="info">{C.noLocationRead}</Alert>
      ) : areas.isError ? (
        <Alert tone="danger" title={C.areasLoadError}>
          <Button type="button" variant="outline" size="sm" onClick={() => void areas.refetch()}>
            {C.retry}
          </Button>
        </Alert>
      ) : (
        receiving.length === 0 && <Alert tone="warning">{C.noReceivingArea}</Alert>
      )}
      <ReceiptCountForm
        // Phiếu được lưu / đổi ở nơi khác → dựng lại form từ dữ liệu mới
        key={countSignature(receipt)}
        receiptId={receipt.id}
        rows={buildCountRows(receipt, lines, defaultLocation)}
        rebuild={(saved) => buildCountRows(saved, lines, defaultLocation)}
        areas={receiving}
        lot={receipt.productionOrderCode ?? ""}
        onDirtyChange={onDirtyChange}
      />
    </>
  );
}

/**
 * Khối kiểm đếm theo thùng trên trang chi tiết phiếu (docs 03 §4.1 bước 2–5). Gate qua `receiptCountGate`: chỉ phiếu
 * theo Đơn sản xuất còn nháp và người có quyền sửa; phiếu kho tự lập mà thiếu quyền đọc Đơn sản xuất → báo lý do.
 */
export function ReceiptCountSection({
  receipt,
  onDirtyChange,
  onFailedChange,
}: {
  receipt: GoodsReceipt;
  onDirtyChange: (dirty: boolean) => void;
  /** Không tải được dòng của Đơn sản xuất (form không dựng được). */
  onFailedChange?: (failed: boolean) => void;
}) {
  const gate = receiptCountGate(receipt, usePermissionChecker());
  if (!gate) return null;
  return (
    <DetailSection bare title={C.title}>
      {gate.disabledReason ? (
        <Alert tone="info">{gate.disabledReason}</Alert>
      ) : (
        <CountBody
          receipt={receipt}
          onDirtyChange={onDirtyChange}
          onFailedChange={onFailedChange}
        />
      )}
    </DetailSection>
  );
}
