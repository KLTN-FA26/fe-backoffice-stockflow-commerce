"use client";

import { useEffect, useId } from "react";

import { ORDER_RELEASE_LABELS, ORDER_RELEASE_READINESS_LABELS } from "@/constants";
import { Label } from "@/components/ui/label";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";

import { nextBatchToRelease } from "../delivery-batch-api";
import { formatWindowRange } from "../delivery-window-rules";
import { useDeliverySchedule } from "../queries";

const L = ORDER_RELEASE_LABELS.batch;

interface ReleaseBatchFieldProps {
  orderId: string;
  value: string;
  onChange: (batchId: string) => void;
}

/**
 * Ô "Đợt giao" của hộp thoại release (docs 17 §4.5, BR-29): hiện lịch giao của đơn để chọn đợt cần release. Chỉ mount
 * khi người dùng đọc được lịch giao (`sales-order-delivery-batches:READ`). Đơn không có lịch giao (một lần giao) → không có ô. Đợt đã
 * release không chọn được; BE vẫn là bên quyết (409 DELIVERY_BATCH_NOT_NEXT nếu không phải đợt kế tiếp).
 */
export function ReleaseBatchField({ orderId, value, onChange }: ReleaseBatchFieldProps) {
  const id = useId();
  const schedule = useDeliverySchedule(orderId);
  const batches = schedule.data?.batches;
  // L2 (BE-API): đợt BE nói xuất kho được lúc này — chỉ đợt đó chọn được, mọi đợt khác khoá
  const readiness = schedule.data?.releaseReadiness;
  const onlyBatchId = readiness?.releasable ? readiness.deliveryBatchId : null;
  // Mặc định: đợt BE cho xuất, không thì đợt kế tiếp (xem `nextBatchToRelease`), điền một lần khi lịch tải xong
  useEffect(() => {
    const next = !value && batches ? (onlyBatchId ?? nextBatchToRelease(batches)?.batchId) : null;
    if (next) onChange(next);
  }, [batches, value, onChange, onlyBatchId]);
  if (schedule.isError) return <p className="text-ink-tertiary text-xs">{L.failed}</p>;
  if (schedule.isPending) return <p className="text-ink-tertiary text-xs">{L.loading}</p>;
  if (!batches || batches.length === 0) return null;
  return (
    <div>
      <Label htmlFor={id} className={FIELD_LABEL_CLASS}>
        {L.label}
      </Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className={`${FORM_SELECT_CLASS} mt-1`}>
          <SelectValue placeholder={L.label} />
        </SelectTrigger>
        <SelectContent>
          {batches.map((batch) => (
            <SelectItem
              key={batch.batchId}
              value={batch.batchId}
              disabled={!!batch.releasedAt || (!!onlyBatchId && batch.batchId !== onlyBatchId)}
            >
              {L.option(
                batch.seq,
                batch.windowStart || batch.windowEnd
                  ? formatWindowRange(batch.windowStart, batch.windowEnd)
                  : null,
              )}{" "}
              · {L.states[batch.state]}
              {batch.releasedAt
                ? ` · ${L.released}`
                : onlyBatchId && batch.batchId !== onlyBatchId
                  ? ` · ${ORDER_RELEASE_READINESS_LABELS.batchLocked}`
                  : ""}
              {batch.lines.length > 0 &&
                ` · ${L.held(
                  batch.lines.reduce((sum, line) => sum + line.heldCartons, 0),
                  batch.lines.reduce((sum, line) => sum + line.cartons, 0),
                )}`}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-ink-tertiary mt-1 text-xs">{L.hint}</p>
    </div>
  );
}
