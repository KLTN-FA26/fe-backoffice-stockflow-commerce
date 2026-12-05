"use client";

import { Download, FileText } from "lucide-react";

import { UI_LABELS } from "@/constants";
import { canDownloadDeliveryNote } from "@/features/shipping/shipment-lifecycle";
import { useDownloadDeliveryNote } from "@/features/shipping/delivery-note-mutations";
import { shippingErrorMessage } from "@/features/shipping/errors";
import { saveFile } from "@/lib/api/file-download";
import { openBlob } from "@/lib/files/open-blob";
import { ActionTrigger } from "@/components/shared/ObjectActions";

import { useShippingActor } from "../useShippingActor";

import type { Shipment } from "@/features/shipping/types";

const L = UI_LABELS.shipping.shipment.deliveryNote;

/** Có mục "Tải PDF biên bản" cho lô này không (`canDownloadDeliveryNote`; UI-only — Backend phải re-check). */
export function useCanDownloadDeliveryNote(shipment: Shipment["shipment"]): boolean {
  return canDownloadDeliveryNote(shipment, useShippingActor());
}

/**
 * Mục "Xem PDF biên bản" / "Tải PDF biên bản" (PDF biên bản giao nhận của lô giao, docs 09 §4.2 / BE `delivery-note`) trong menu thao tác của
 * đầu trang. Menu đóng ngay sau khi bấm nên câu lỗi KHÔNG đặt cạnh mục: trang nhận lỗi qua `onError` (câu tiếng Việt,
 * `null` = xoá lỗi) và hiện ngay dưới hàng nút.
 */
export function DeliveryNoteAction({
  shipment,
  onError,
  mode = "open",
}: {
  shipment: Shipment["shipment"];
  onError: (message: string | null) => void;
  /** `open`: xem PDF ở tab mới (mục chính); `download`: lưu file về máy. */
  mode?: "open" | "download";
}) {
  const { mutate, isPending } = useDownloadDeliveryNote();
  if (!useCanDownloadDeliveryNote(shipment)) return null;

  const download = () => {
    onError(null);
    mutate(
      { shipmentId: shipment.shipmentId, shipmentCode: shipment.code },
      {
        onSuccess: ({ blob, fileName }) =>
          mode === "download" ? saveFile({ blob, fileName }) : openBlob(blob, fileName),
        onError: (failure) => onError(shippingErrorMessage(failure)),
      },
    );
  };

  return (
    <ActionTrigger
      icon={mode === "download" ? Download : FileText}
      label={isPending ? L.downloading : mode === "download" ? L.download : L.button}
      loading={isPending}
      onClick={download}
    />
  );
}
