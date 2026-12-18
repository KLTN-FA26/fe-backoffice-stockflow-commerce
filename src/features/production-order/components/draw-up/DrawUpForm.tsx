"use client";

import { useState } from "react";
import Link from "next/link";

import {
  ADMIN_ROUTES,
  ORDER_PERMISSIONS,
  PRODUCER_PERMISSIONS,
  PRODUCTION_LABELS,
} from "@/constants";
import { useCan } from "@/lib/auth";
import { formatDate, formatNumber } from "@/lib/format";
import { useProducerDirectory } from "@/lib/references/producer-options";

import { productionOrderErrorMessage } from "@/features/production-order/errors";
import { useDrawUpProductionOrder } from "@/features/production-order/mutations";
import { useSalesOrderRoute } from "@/features/production-order/queries";
import { routeProducersOf } from "@/features/production-order/route-api";

import { Alert } from "@/components/shared/Alert";
import { FormField } from "@/components/shared/FormField";
import { Button } from "@/components/ui/button";

import { ProducerField } from "./ProducerField";
import { RouteProducerActions } from "./RouteProducerActions";

import type { ProductionOrder } from "@/features/production-order/types";
import type { ShortDeliveryBatch } from "@/features/production-order/schedule-schemas";

const L = PRODUCTION_LABELS.drawUp;
const REASON_ID = "draw-up-blocked";

/**
 * Thanh đáy cố định của panel đợt: xem trước đơn nháp sẽ tạo, chọn đơn vị sản xuất đang dùng, lập (docs 17 §4.3 bước 6,
 * BR-05). BE tự điền dòng thiếu, kho nhận = kho xuất, ngày cần hàng = đầu cửa sổ giao (BR-26) — dòng xem trước nói trước
 * điều đó. Đơn bán chưa chọn kho xuất → khoá kèm lý do (BE từ chối `PRODUCTION_ORDER_NOT_ALLOWED`). Lập xong báo lên
 * (`onDrawn`) để panel sang đợt kế tiếp. Backend phải re-check quyền và số thiếu (409 NOTHING_SHORT).
 *
 * HOP-DONG-API 18/12 §8.3: đơn bán theo phương án đã khoá lập theo xưởng của phương án (chỉ đọc, mỗi xưởng một đơn
 * nháp); chỉ đơn không có yêu cầu xin giá còn chọn đơn vị tự do. Chưa tải được phương án thì như cũ (BE vẫn kiểm).
 */
export function DrawUpForm({
  batch,
  needBy,
  totals,
  onClose,
  onDrawn,
}: {
  batch: ShortDeliveryBatch;
  /** Đầu cửa sổ giao hiệu lực — ngày cần hàng BE sẽ ghi (BR-26). */
  needBy: string | null | undefined;
  totals: { lines: number; cartons: number; units: number | null };
  onClose: () => void;
  onDrawn: (created: ProductionOrder) => void;
}) {
  const drawUp = useDrawUpProductionOrder();
  // `GET /orders/{id}/route` cần `sales-orders:READ` — không có thì không gọi, lập như đơn không có phương án (BE vẫn kiểm)
  const canReadOrder = useCan(ORDER_PERMISSIONS.read);
  const route = useSalesOrderRoute(batch.salesOrderId, canReadOrder);
  const routed = route.data?.fromRoute === true;
  const routeProducers =
    route.data && routed
      ? routeProducersOf(
          route.data,
          batch.lines.map((line) => line.orderLineId),
        )
      : [];
  const routeLoading = canReadOrder && route.isPending;
  const free = !routed && !routeLoading;
  // Danh bạ đơn vị cần `sales-producers:READ` — không có thì không gọi (BE trả 403), form báo không có đơn vị để chọn
  const { active } = useProducerDirectory(useCan(PRODUCER_PERMISSIONS.read) && free);
  const [chosenId, setChosenId] = useState("");
  // Chỉ có một đơn vị đang dùng → chọn sẵn (R6); người dùng vẫn đổi được nếu sau này có thêm
  const producerId = chosenId || (active.length === 1 ? (active[0]?.id ?? "") : "");
  const [error, setError] = useState<string | null>(null);
  const message = error ?? (free && active.length === 0 ? L.noProducers : null);
  const noWarehouse = !batch.shippingWarehouseId;
  const blocked = noWarehouse ? null : producerId === "" ? L.blockedNoProducer : null;
  const preview = [
    L.preview(
      totals.lines,
      formatNumber(totals.cartons),
      totals.units === null ? null : formatNumber(totals.units),
    ),
    batch.shippingWarehouseCode && L.previewWarehouse(batch.shippingWarehouseCode),
    needBy && L.previewNeedBy(formatDate(needBy)),
  ].filter(Boolean);
  const submit = (chosen: string | undefined = producerId) => {
    setError(null);
    drawUp.mutate(
      { salesOrderId: batch.salesOrderId, deliveryBatchSeq: batch.seq, producerId: chosen },
      {
        onSuccess: onDrawn,
        onError: (failure) => setError(productionOrderErrorMessage(failure)),
      },
    );
  };
  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-ink-secondary text-[0.8125rem]">
        <span className="text-ink-primary font-semibold">{L.previewTitle}: </span>
        {preview.join(" · ")}
      </p>
      {noWarehouse && (
        <Alert tone="warning">
          {L.blockedNoWarehouse}{" "}
          <Link
            href={ADMIN_ROUTES.orders.detail(batch.salesOrderId)}
            className="text-accent-text font-medium hover:underline"
          >
            {L.goToOrder}
          </Link>
        </Alert>
      )}
      {message && <Alert tone="danger">{message}</Alert>}
      {routeLoading && <p className="text-ink-tertiary text-xs">{L.routeLoading}</p>}
      {routed && (
        <RouteProducerActions
          producers={routeProducers}
          disabled={noWarehouse || drawUp.isPending}
          onCancel={onClose}
          onSubmit={submit}
        />
      )}
      {free && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1">
            <FormField id="draw-up-producer" label={L.producer} required>
              <ProducerField producers={active} value={producerId} onChange={setChosenId} />
            </FormField>
          </div>
          <div className="flex items-center gap-2">
            {blocked && (
              <span id={REASON_ID} className="text-ink-tertiary text-xs">
                {blocked}
              </span>
            )}
            <Button type="button" variant="outline" onClick={onClose}>
              {L.cancel}
            </Button>
            <Button
              type="button"
              onClick={() => submit()}
              disabled={noWarehouse || producerId === "" || drawUp.isPending}
              aria-describedby={blocked ? REASON_ID : undefined}
            >
              {L.submit}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
