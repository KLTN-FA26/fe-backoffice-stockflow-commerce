"use client";

import { useId } from "react";

import { SAMPLE_SKU_LABELS } from "@/constants";
import { cn } from "@/lib/utils";

import { skuOptionLabel } from "@/features/production-order/sample-skus";

import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";

import type { SkuOption } from "@/features/production-order/sample-skus";

const L = SAMPLE_SKU_LABELS;

interface Props {
  options: readonly SkuOption[];
  value: string | undefined;
  onChange: (lineId: string) => void;
  /** Nhãn nhìn thấy cạnh ô (rule Select: luôn có nhãn bằng mắt). */
  label: string;
  /** Tên truy cập đầy đủ khi nhãn nhìn thấy ngắn (vd "SKU trong tệp a.jpg"). */
  ariaLabel?: string;
  placeholder?: string;
  disabled?: boolean;
}

/**
 * Chọn SKU (dòng Đơn sản xuất) cho tệp mẫu (D137). Một SKU duy nhất thì không có gì để chọn: hiện chữ cố định. Không
 * chứa nghiệp vụ — danh sách SKU hợp lệ do `uploadableSkus` quyết định.
 */
export function FileSkuSelect({
  options,
  value,
  onChange,
  label,
  ariaLabel,
  placeholder = L.skuPlaceholder,
  disabled,
}: Props) {
  const id = useId();
  const only = options.length === 1 ? options[0] : undefined;
  if (only) return <p className="text-ink-secondary text-xs">{L.fixedSku(skuOptionLabel(only))}</p>;
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className={`${FIELD_LABEL_CLASS} shrink-0`}>
        {label}
      </label>
      <Select value={value ?? ""} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger
          id={id}
          aria-label={ariaLabel}
          className={cn(FORM_SELECT_CLASS, "h-8 min-w-0")}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <TitledSelectContent title={L.skuOptions}>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {skuOptionLabel(option)}
            </SelectItem>
          ))}
        </TitledSelectContent>
      </Select>
    </div>
  );
}
