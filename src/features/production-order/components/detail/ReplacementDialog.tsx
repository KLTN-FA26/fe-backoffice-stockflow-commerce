"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { ADMIN_ROUTES, PRODUCTION_LABELS } from "@/constants";
import { WORKSHOP_CHOICE_LABELS as W } from "@/constants/labels-workshop";
import { ApiError } from "@/lib/api/error";

import { productionOrderErrorMessage } from "@/features/production-order/errors";
import { useDrawUpReplacement } from "@/features/production-order/mutations";
import { useWorkshopOptions } from "@/features/production-order/queries";
import { replacementChoice } from "@/features/production-order/workshop-choice";

import { CELL } from "@/components/shared/column-helpers";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Skeleton } from "@/components/shared/Skeleton";

import { WorkshopRadios } from "../draw-up/WorkshopRadios";

import type { ProductionOrder } from "@/features/production-order/types";
import type { WriteOff } from "@/features/production-order/workshop-choice-schemas";

const L = PRODUCTION_LABELS.writeOff;

/**
 * Lỗi lập bù: "không còn thiếu" ở đây là của mã đã chọn, không phải của cả đợt giao. Một mã mà không đợt nào thiếu thì
 * thùng hỏng đã trừ vào phần giữ cho giao bù (BE nhả phần giữ đó trước): lập ở thẻ giao thiếu.
 */
const errorOf = (failure: unknown, skuCount: number) => {
  if (!(failure instanceof ApiError) || failure.code !== "PRODUCTION_ORDER_NOTHING_SHORT")
    return productionOrderErrorMessage(failure);
  return skuCount > 1 ? L.nothingShort : L.nothingShortOne;
};

/**
 * Lập đơn bù cho các thùng hỏng đã chọn (docs 17 §4.13; BE `POST /{id}/replacements`). Số thùng là số thùng đã chọn; kho
 * một xưởng thì chỉ hiện tên, nhiều xưởng thì chọn xưởng. Lập xong mở đơn bù.
 */
export function ReplacementDialog({
  order,
  writeOffs,
  onClose,
}: {
  order: ProductionOrder;
  writeOffs: readonly WriteOff[];
  onClose: () => void;
}) {
  const router = useRouter();
  const drawUp = useDrawUpReplacement();
  const [workshopId, setWorkshopId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const seq = order.deliveryBatchSeq;
  const options = useWorkshopOptions(
    seq == null ? null : { salesOrderId: order.salesOrderId, batchSeq: seq },
  );
  const cartons = new Map<string, number>();
  for (const { sku } of writeOffs) cartons.set(sku, (cartons.get(sku) ?? 0) + 1);
  const skus = new Set(cartons.keys());
  const choice = replacementChoice(options.data ?? [], workshopId, skus);
  const failed = seq == null || options.isError;
  const submit = () => {
    setError(null);
    drawUp.mutate(
      {
        id: order.id,
        adjustmentIds: writeOffs.map((row) => row.adjustmentId),
        workshopId: choice.workshopId,
      },
      {
        onSuccess: (created) => {
          onClose();
          router.push(ADMIN_ROUTES.productionOrders.detail(created.id));
        },
        onError: (failure) => setError(errorOf(failure, skus.size)),
      },
    );
  };
  return (
    <FormDialog open onOpenChange={(next) => !next && onClose()}>
      <FormDialogBody
        title={L.dialogTitle}
        submitLabel={L.submit}
        canSubmit={!!options.data && choice.blocked === null}
        isPending={drawUp.isPending}
        error={error ?? (failed ? W.loadFailed : null)}
        onSubmit={submit}
        onCancel={onClose}
      >
        <ul className="space-y-1 text-[0.8125rem]">
          {[...cartons].map(([sku, count]) => (
            <li key={sku} className="flex justify-between gap-4">
              <span className={CELL.sku}>{sku}</span>
              <span className={CELL.number}>{L.cartons(count)}</span>
            </li>
          ))}
        </ul>
        {!failed && !options.data && <Skeleton className="h-9 w-full" />}
        {options.data && choice.choosing && (
          <WorkshopRadios
            options={options.data}
            value={workshopId}
            skus={skus}
            onChange={setWorkshopId}
          />
        )}
        {choice.option && !choice.choosing && (
          <p className="text-ink-primary text-[0.8125rem]">
            {W.workshop}: {choice.option.workshopName}
          </p>
        )}
        {options.data && choice.blocked && (
          <p className="text-ink-secondary text-xs">{choice.blocked}</p>
        )}
      </FormDialogBody>
    </FormDialog>
  );
}
