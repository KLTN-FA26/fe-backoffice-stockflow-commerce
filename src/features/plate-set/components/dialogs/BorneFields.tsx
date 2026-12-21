"use client";

import { Controller, useWatch } from "react-hook-form";

import { ORDER_PERMISSIONS, QUOTE_PERMISSIONS } from "@/constants";
import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { usePermissionChecker } from "@/lib/auth";

import { OrderPicker } from "@/components/backoffice/OrderPicker";
import { FormField } from "@/components/shared/FormField";
import { Checkbox } from "@/components/ui/checkbox";

import { BorneQuotePicker } from "./BorneQuotePicker";
import { ChoiceField } from "./fields";

import type { Control, UseFormSetValue } from "react-hook-form";
import type { RemakeBody, RemakeValues } from "../../types";

const D = PLATE_SET_LABELS.dialog;

/**
 * "Công ty chịu" làm lại khuôn hết hạn: chỉ cho đúng một đơn hàng hoặc báo giá đứng trên khuôn trước ngày hết hạn
 * (BE `requireExpiryBorne`). Chọn đơn cần `sales-orders:READ`, báo giá cần `sales-quotes:READ`.
 */
export function BorneFields({
  control,
  setValue,
  error,
  picked,
  onPicked,
}: {
  control: Control<RemakeValues, unknown, RemakeBody>;
  setValue: UseFormSetValue<RemakeValues>;
  error?: string;
  /** Số đơn / số báo giá đã chọn (ô tìm không giữ chữ đã chọn). */
  picked: string;
  onPicked: (label: string) => void;
}) {
  const can = usePermissionChecker();
  const kinds = [
    ...(can(ORDER_PERMISSIONS.read) ? [{ value: "ORDER" as const, label: D.borneOrder }] : []),
    ...(can(QUOTE_PERMISSIONS.read) ? [{ value: "QUOTE" as const, label: D.borneQuote }] : []),
  ];
  const borne = useWatch({ control, name: "companyBorne" });
  const kind = useWatch({ control, name: "borneKind" });
  const choose = (id: string, label: string) => {
    setValue("borneForId", id, { shouldValidate: true });
    onPicked(label);
  };
  return (
    <>
      <Controller
        control={control}
        name="companyBorne"
        render={({ field }) => (
          <label className="text-ink-secondary flex items-center gap-2 text-[0.8125rem]">
            <Checkbox
              id="plate-remake-borne"
              checked={field.value}
              disabled={kinds.length === 0}
              onCheckedChange={(value) => {
                field.onChange(value === true);
                setValue("borneForId", "", { shouldValidate: true });
                onPicked("");
              }}
            />
            {D.companyBorne}
          </label>
        )}
      />
      {borne && kinds.length > 1 && (
        <Controller
          control={control}
          name="borneKind"
          render={({ field }) => (
            <ChoiceField
              id="plate-remake-borne-kind"
              label={D.borneKind}
              required
              value={field.value}
              onChange={(next) => {
                field.onChange(next);
                choose("", "");
              }}
              options={kinds}
            />
          )}
        />
      )}
      {borne && (
        <FormField
          id="plate-remake-borne-for"
          label={kind === "QUOTE" ? D.borneQuote : D.borneOrder}
          required
          error={error}
        >
          {kind === "QUOTE" ? (
            <BorneQuotePicker
              id="plate-remake-borne-for"
              onSelect={(quote) => choose(quote.id, quote.quoteNumber)}
            />
          ) : (
            <OrderPicker
              id="plate-remake-borne-for"
              className="w-full"
              label={D.borneOrder}
              placeholder={D.borneOrderPick}
              onSelect={(order) => choose(order.orderId, order.orderNumber)}
            />
          )}
          {picked && <p className="text-ink-primary font-mono text-[0.8125rem]">{picked}</p>}
        </FormField>
      )}
    </>
  );
}
