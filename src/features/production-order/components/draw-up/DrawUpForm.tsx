"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { ADMIN_ROUTES, PRODUCER_PERMISSIONS, PRODUCTION_LABELS } from "@/constants";
import { useCan } from "@/lib/auth";
import { useProducerDirectory } from "@/lib/references/producer-options";

import { productionOrderErrorMessage } from "@/features/production-order/errors";
import { useDrawUpProductionOrder } from "@/features/production-order/mutations";

import { Alert } from "@/components/shared/Alert";
import { FormField } from "@/components/shared/FormField";
import { Button } from "@/components/ui/button";

import { ProducerField } from "./ProducerField";

import type { ShortDeliveryBatch } from "@/features/production-order/schedule-schemas";

const L = PRODUCTION_LABELS.drawUp;

/**
 * Chân panel: chọn đơn vị sản xuất đang dùng rồi lập đơn nháp cho đợt (docs 17 §4.3 bước 6, BR-05). Xong → sang chi
 * tiết đơn nháp để sửa / gửi cho đơn vị sản xuất. Backend phải re-check quyền và số thiếu (409 NOTHING_SHORT).
 */
export function DrawUpForm({ batch, onClose }: { batch: ShortDeliveryBatch; onClose: () => void }) {
  const router = useRouter();
  const drawUp = useDrawUpProductionOrder();
  // Danh bạ đơn vị cần `sales-producers:READ` — không có thì không gọi (BE trả 403), form báo không có đơn vị để chọn
  const { active } = useProducerDirectory(useCan(PRODUCER_PERMISSIONS.read));
  const [chosenId, setChosenId] = useState("");
  // Chỉ có một đơn vị đang dùng → chọn sẵn (R6); người dùng vẫn đổi được nếu sau này có thêm
  const producerId = chosenId || (active.length === 1 ? (active[0]?.id ?? "") : "");
  const [error, setError] = useState<string | null>(null);
  const message = error ?? (active.length === 0 ? L.noProducers : null);

  const submit = () => {
    setError(null);
    drawUp.mutate(
      { salesOrderId: batch.salesOrderId, deliveryBatchSeq: batch.seq, producerId },
      {
        onSuccess: (created) => router.push(ADMIN_ROUTES.productionOrders.detail(created.id)),
        onError: (failure) => setError(productionOrderErrorMessage(failure)),
      },
    );
  };

  return (
    <div className="border-border-default flex flex-col gap-3 border-t pt-4">
      <FormField id="draw-up-producer" label={L.producer} required>
        <ProducerField producers={active} value={producerId} onChange={setChosenId} />
      </FormField>
      {message && <Alert tone="danger">{message}</Alert>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          {L.cancel}
        </Button>
        <Button type="button" onClick={submit} disabled={producerId === "" || drawUp.isPending}>
          {L.submit}
        </Button>
      </div>
    </div>
  );
}
