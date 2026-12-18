"use client";

import { useState } from "react";

import {
  ROUTE_CHANGE_LABELS as C,
  PRICING_ROUTE_LABELS as R,
} from "@/constants/labels-pricing-request-form";
import { PRICING_REQUEST_LIMITS } from "@/constants/quote-costing";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { FormField } from "@/components/shared/FormField";
import { OptionCombobox } from "@/components/shared/OptionCombobox";

import { pricingErrorMessage } from "../../errors";
import { askRouteChangeSchema } from "../../input-schemas";
import { useRoutingView } from "../../queries";
import { useAskRouteChange } from "../../route-change-mutations";
import { comboText, producerOptions, warehouseOptions } from "../routing/route-options";

import type { PricingRequest } from "../../types";

const WAREHOUSE = comboText(
  R.warehouse,
  C.dialogs.keepWarehouse,
  R.warehouseSearch,
  R.warehouseUnknown,
);
const PRODUCER = comboText(R.producer, C.dialogs.keepProducer, R.producerSearch, R.producerNone);

/**
 * "Xin đổi phương án" (HOP-DONG-API §5) sau khi giá đã có: Điều phối chọn kho và / hoặc xưởng mới cho dòng nào đổi, kèm
 * lý do; ô để trống = giữ nguyên. Kế toán tính lại, QLKD duyệt khi giá vốn tăng.
 */
export function AskRouteChangeDialog({
  request,
  onClose,
}: {
  request: PricingRequest;
  onClose: () => void;
}) {
  const view = useRoutingView(request.id, true);
  const ask = useAskRouteChange();
  const [warehouseId, setWarehouseId] = useState("");
  const [producers, setProducers] = useState<Record<string, string>>({});
  const [invalid, setInvalid] = useState(false);
  const warehouses = warehouseOptions(view.data?.warehouses ?? []);
  const send = (reason = "") => {
    const parsed = askRouteChangeSchema.safeParse({
      warehouseId,
      lines: (view.data?.lines ?? []).map((line) => ({
        lineId: line.lineId,
        producerId: producers[line.lineId] ?? "",
      })),
      reason,
    });
    setInvalid(!parsed.success);
    if (!parsed.success) return;
    ask.mutate(
      {
        pricingRequestId: request.id,
        body: {
          version: request.version,
          warehouseId: parsed.data.warehouseId || null,
          lines: parsed.data.lines.filter((line) => line.producerId !== ""),
          reason: parsed.data.reason,
        },
      },
      { onSuccess: onClose },
    );
  };
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !ask.isPending && onClose()}
      title={C.dialogs.askTitle}
      description={request.requestNumber}
      variant="default"
      confirmLabel={C.dialogs.send}
      requireReason
      reasonLabel={C.dialogs.reason}
      reasonMaxLength={PRICING_REQUEST_LIMITS.routeChangeReasonMax}
      closeOnConfirm={false}
      loading={ask.isPending}
      error={
        invalid ? C.dialogs.nothingChanges : ask.isError ? pricingErrorMessage(ask.error) : null
      }
      onConfirm={send}
    >
      <div className="space-y-3">
        <FormField id="change-warehouse" label={R.warehouse}>
          <OptionCombobox
            id="change-warehouse"
            text={WAREHOUSE}
            displayValue={warehouses.find((option) => option.value === warehouseId)?.label ?? ""}
            options={warehouses}
            loading={view.isPending}
            onSelect={setWarehouseId}
            onClear={() => setWarehouseId("")}
          />
        </FormField>
        {(view.data?.lines ?? []).map((line) => {
          const options = producerOptions(line);
          return (
            <FormField key={line.lineId} id={`change-${line.lineId}`} label={line.sku}>
              <OptionCombobox
                id={`change-${line.lineId}`}
                text={PRODUCER}
                displayValue={
                  options.find((option) => option.value === producers[line.lineId])?.label ?? ""
                }
                options={options}
                onSelect={(producerId) =>
                  setProducers((current) => ({ ...current, [line.lineId]: producerId }))
                }
                onClear={() => setProducers((current) => ({ ...current, [line.lineId]: "" }))}
              />
            </FormField>
          );
        })}
      </div>
    </ConfirmDialog>
  );
}
