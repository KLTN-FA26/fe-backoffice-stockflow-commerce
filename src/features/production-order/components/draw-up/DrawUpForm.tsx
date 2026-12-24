"use client";

import { useState } from "react";
import Link from "next/link";

import { ADMIN_ROUTES, PRODUCTION_LABELS } from "@/constants";

import { productionOrderErrorMessage } from "@/features/production-order/errors";
import { useDrawUpProductionOrder } from "@/features/production-order/mutations";
import { stillLacking } from "@/features/production-order/workshop-choice";

import { Alert } from "@/components/shared/Alert";

import { DrawUpFooter } from "./DrawUpFooter";

import type { ProductionOrder } from "@/features/production-order/types";
import type { ShortDeliveryBatch } from "@/features/production-order/schedule-schemas";
import type { WorkshopChoiceForm } from "./useWorkshopChoice";

const L = PRODUCTION_LABELS.drawUp;

/**
 * Lập đơn nháp cho đợt giao (docs 17 §4.3 bước 6, BR-05, ADR-0023). BE tự điền kho nhận = kho xuất và ngày cần hàng (trước
 * cửa sổ giao vài ngày, BR-26) nên thanh đáy không đoán ngày; kho một xưởng thì cả xưởng và dòng, kho nhiều xưởng thì gửi phần Điều phối đã chọn. Đơn bán chưa
 * chọn kho xuất → khoá kèm lý do (BE từ chối `PRODUCTION_ORDER_AWAITING_SHIPPING_WAREHOUSE`). Lập xong báo lên (`onDrawn`): đợt còn thiếu
 * thì panel ở lại để giao tiếp cho xưởng khác, không thì sang đợt kế tiếp.
 */
export function DrawUpForm({
  batch,
  choice,
  unitsPerCartonOf,
  onClose,
  onDrawn,
}: {
  batch: ShortDeliveryBatch;
  choice: WorkshopChoiceForm;
  unitsPerCartonOf: (orderLineId: string) => number | null | undefined;
  onClose: () => void;
  onDrawn: (created: ProductionOrder, stillShort: boolean) => void;
}) {
  const drawUp = useDrawUpProductionOrder();
  const [error, setError] = useState<string | null>(null);
  const { state } = choice;
  const noWarehouse = !batch.shippingWarehouseId;
  const submit = () => {
    if (!state.body) return;
    const stillShort = stillLacking(state.option, state.picked);
    setError(null);
    drawUp.mutate(
      { salesOrderId: batch.salesOrderId, deliveryBatchSeq: batch.seq, ...state.body },
      {
        onSuccess: (created) => {
          choice.reset();
          onDrawn(created, stillShort);
        },
        onError: (failure) => setError(productionOrderErrorMessage(failure)),
      },
    );
  };
  return (
    <DrawUpFooter
      state={state}
      unitsPerCartonOf={unitsPerCartonOf}
      facts={[
        batch.shippingWarehouseCode && L.previewWarehouse(batch.shippingWarehouseCode),
      ].filter((fact): fact is string => Boolean(fact))}
      notice={
        noWarehouse && (
          <Alert tone="warning">
            {L.blockedNoWarehouse}{" "}
            <Link
              href={ADMIN_ROUTES.orders.detail(batch.salesOrderId)}
              className="text-accent-text font-medium hover:underline"
            >
              {L.goToOrder}
            </Link>
          </Alert>
        )
      }
      blocked={noWarehouse ? L.noWarehouse : state.blocked}
      error={error}
      pending={drawUp.isPending}
      onSubmit={submit}
      onCancel={onClose}
    />
  );
}
