"use client";

import { Controller } from "react-hook-form";

import { RETURN_RECEIVING_LABELS } from "@/constants/labels-return-receiving";
import { RETURN_LIMITS } from "@/constants/returns";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { fieldA11y } from "@/components/shared/FormField";
import { FORM_INPUT_CLASS, FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { Input } from "@/components/ui/input";

import type { UseFormReturn } from "react-hook-form";
import type { LooseLineFormValues, ReturnProgress } from "../types";

const RL = RETURN_RECEIVING_LABELS.loose;

/**
 * WF-05: phiếu của yêu cầu trả hàng có số theo SKU (BE `returnProgress`) → chọn trong các SKU được duyệt kèm số còn nhận
 * được; BE cũ → ô gõ SKU như trước.
 */
export function LooseSkuField({
  form,
  approved,
  error,
}: {
  form: UseFormReturn<LooseLineFormValues>;
  approved: readonly ReturnProgress[] | null;
  error: string | undefined;
}) {
  return approved ? (
    <Controller
      control={form.control}
      name="sku"
      render={({ field }) => (
        <Select value={field.value} onValueChange={field.onChange}>
          <SelectTrigger
            className={`${FORM_SELECT_CLASS} font-[family-name:var(--font-mono)]`}
            {...fieldA11y("rr-loose-sku", error)}
          >
            <SelectValue placeholder={RL.skuPlaceholder} />
          </SelectTrigger>
          <SelectContent>
            {approved.map((row) => (
              <SelectItem key={row.sku} value={row.sku}>
                {row.sku} · {RL.remaining(row.remainingQuantity)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    />
  ) : (
    <Input
      maxLength={RETURN_LIMITS.skuMax}
      className={`${FORM_INPUT_CLASS} font-[family-name:var(--font-mono)]`}
      {...fieldA11y("rr-loose-sku", error)}
      {...form.register("sku")}
    />
  );
}
