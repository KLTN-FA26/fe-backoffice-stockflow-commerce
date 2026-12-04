"use client";

import { FileDown } from "lucide-react";

import { UI_LABELS } from "@/constants";
import { canDownloadDeliveryNote } from "@/features/shipping/shipment-lifecycle";
import { useDownloadDeliveryNote } from "@/features/shipping/delivery-note-mutations";
import { shippingErrorMessage } from "@/features/shipping/errors";
import { saveBlob } from "@/features/shipping/save-blob";
import { ActionTrigger } from "@/components/shared/ObjectActions";

import { useShippingActor } from "../useShippingActor";

import type { Shipment } from "@/features/shipping/types";

const L = UI_LABELS.shipping.shipment.deliveryNote;

/** Có mục "Tải PDF biên bản" cho lô này không (`canDownloadDeliveryNote`; UI-only — Backend phải re-check). */
export function useCanDownloadDeliveryNote(shipment: Shipment["shipment"]): boolean {
  return canDownloadDeliveryNote(shipment, useShippingActor());
}

/**
 * Mục "Tải PDF biên bản" (PDF biên bản giao nhận của lô giao, docs 09 §4.2 / BE `delivery-note`) trong menu thao tác của
 * đầu trang. Menu đóng ngay sau khi bấm nên câu lỗi KHÔNG đặt cạnh mục: trang nhận lỗi qua `onError` (câu tiếng Việt,
 * `null` = xoá lỗi) và hiện ngay dưới hàng nút.
 */
export function DeliveryNoteAction({
  shipment,
  onError,
}: {
  shipment: Shipment["shipment"];
  onError: (message: string | null) => void;
}) {
  const { mutate, isPending } = useDownloadDeliveryNote();
  if (!useCanDownloadDeliveryNote(shipment)) return null;

  const download = () => {
    onError(null);
    mutate(
      { shipmentId: shipment.shipmentId, shipmentCode: shipment.code },
      {
        onSuccess: ({ blob, fileName }) => saveBlob(blob, fileName),
        onError: (failure) => onError(shippingErrorMessage(failure)),
      },
    );
  };

  return (
    <ActionTrigger
      icon={FileDown}
      label={isPending ? L.downloading : L.button}
      loading={isPending}
      onClick={download}
    />
  );
}
