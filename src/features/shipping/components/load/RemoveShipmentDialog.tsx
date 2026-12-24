"use client";

import { useState } from "react";

import { SHIPPING_LIMITS, UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { shippingErrorMessage } from "@/features/shipping/errors";
import { useRemoveShipmentsFromLoad } from "@/features/shipping/handover-docs-mutations";
import { shipmentRemovalInputSchema } from "@/features/shipping/input-schemas";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";

import { MONO } from "../primitives";

import type { Load, LoadShipment } from "@/features/shipping/types";

const P = UI_LABELS.shipping.pack;

/**
 * "Gỡ lô khỏi xe" (SPEC 04/12/2026 §4.3a, §6.2; BR-40): lô rời xe và kế hoạch, kiện về khu xuất hàng chờ kế hoạch khác, chỉ xe
 * này tính lại sơ đồ, giữ phân xe, bộ chứng từ phải in lại. Hỏi một lần, ghi chú tuỳ chọn. Đơn không cho giao một phần mà còn lô
 * khác trên xe này: BE 409 ORDER_PARTIAL_SHIPMENT_NOT_ALLOWED (cả lần gỡ bị huỷ) → hộp thoại nói `Đơn không giao một phần — gỡ cả
 * các lô này` và chọn sẵn các lô còn lại của đơn trên xe này; bấm "Gỡ lô" lần nữa. FE không tự đoán đơn nào không giao một phần
 * (`LoadResponse` không mang cờ đó) — BE quyết. Backend phải re-check (BR-40).
 */
export function RemoveShipmentDialog({
  load,
  shipment,
  onClose,
}: {
  load: Load;
  shipment: LoadShipment;
  onClose: () => void;
}) {
  const remove = useRemoveShipmentsFromLoad({ onSuccess: onClose });
  const [selected, setSelected] = useState<readonly string[]>([shipment.shipmentId]);
  const [note, setNote] = useState("");
  const [mustGoComplete, setMustGoComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Các lô còn lại của CÙNG đơn trên xe này
  const siblings = load.shipments.filter(
    (other) => other.orderId === shipment.orderId && other.shipmentId !== shipment.shipmentId,
  );

  const toggle = (id: string, checked: boolean) =>
    setSelected((current) =>
      checked ? [...current, id] : current.filter((value) => value !== id),
    );

  const submit = () => {
    const parsed = shipmentRemovalInputSchema.safeParse({ shipmentIds: selected, note });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? null);
      return;
    }
    setError(null);
    remove.mutate(
      {
        loadId: load.loadId,
        expectedVersion: load.version,
        shipmentIds: parsed.data.shipmentIds,
        note: parsed.data.note,
      },
      {
        onError: (failure) => {
          if (
            failure instanceof ApiError &&
            failure.code === "ORDER_PARTIAL_SHIPMENT_NOT_ALLOWED" &&
            siblings.length > 0
          ) {
            setMustGoComplete(true);
            setSelected([shipment.shipmentId, ...siblings.map((other) => other.shipmentId)]);
            setError(null);
            return;
          }
          setError(shippingErrorMessage(failure));
        },
      },
    );
  };

  return (
    <FormDialog open onOpenChange={(next) => !next && !remove.isPending && onClose()}>
      <FormDialogBody
        title={P.removeTitle(shipment.code)}
        submitLabel={P.removeConfirm}
        canSubmit={selected.length > 0}
        isPending={remove.isPending}
        error={error}
        danger
        onSubmit={submit}
        onCancel={() => !remove.isPending && onClose()}
      >
        {mustGoComplete && siblings.length > 0 && (
          <fieldset className="space-y-1.5">
            <legend role="alert" className="text-warning-ink text-[0.8125rem] font-medium">
              {P.removeMustGoComplete}
            </legend>
            <ul className="space-y-1">
              {siblings.map((other) => (
                <li key={other.shipmentId}>
                  <label className="text-ink-primary flex items-start gap-2 text-[0.8125rem]">
                    <Checkbox
                      checked={selected.includes(other.shipmentId)}
                      onCheckedChange={(checked) => toggle(other.shipmentId, checked === true)}
                      aria-label={`${P.removeAlso} ${other.code}`}
                      className="mt-0.5"
                    />
                    <span className={MONO}>{other.code}</span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        )}
        <div>
          <Label htmlFor="remove-shipment-note" className={`${FIELD_LABEL_CLASS} mb-1 block`}>
            {P.note}
          </Label>
          <Textarea
            id="remove-shipment-note"
            rows={2}
            maxLength={SHIPPING_LIMITS.noteMax}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className={FORM_TEXTAREA_CLASS}
          />
        </div>
      </FormDialogBody>
    </FormDialog>
  );
}
