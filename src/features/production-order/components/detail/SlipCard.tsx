"use client";

import { useState } from "react";

import { PRODUCTION_LABELS } from "@/constants";
import { openLink } from "@/lib/files/open-blob";

import { getSlipLink } from "@/features/production-order/api";
import { productionOrderErrorMessage } from "@/features/production-order/errors";

import { PdfDownloadButton } from "@/components/shared/PdfDownloadButton";

const L = PRODUCTION_LABELS.slip;

/** Phiếu đơn sản xuất lưu lúc gửi xưởng (docs 17 §4.3 bước 7) — link vài phút, BE kiểm phiếu còn đúng bản đã gửi. */
export function SlipCard({ orderId }: { orderId: string }) {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = async () => {
    setOpening(true);
    setError(null);
    try {
      // Link là thông tin xác thực ngắn hạn: mở ngay, không lưu
      openLink(await getSlipLink(orderId));
    } catch (failure: unknown) {
      setError(productionOrderErrorMessage(failure));
    } finally {
      setOpening(false);
    }
  };
  return (
    <section aria-label={L.title} className="space-y-2">
      <PdfDownloadButton
        label={L.download}
        pendingLabel={L.downloading}
        pending={opening}
        onDownload={() => void open()}
      />
      {error && (
        <p role="alert" className="text-danger text-xs">
          {error}
        </p>
      )}
    </section>
  );
}
