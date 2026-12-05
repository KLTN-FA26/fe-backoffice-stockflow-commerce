"use client";

import { useState } from "react";
import { Lock } from "lucide-react";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { COMBOBOX_ITEM_CLASS, InputCombobox } from "@/components/shared/InputCombobox";
import { StatusTag } from "@/components/shared/StatusTag";
import { CommandEmpty, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";

import type { CustomerSku } from "@/features/quote/types";

const L = QUOTE_FORM_LABELS.sku;
const STATUS_ROW = "text-[0.8125rem] px-3 py-2";
const MONO = "font-[family-name:var(--font-mono)]";

/** Tên người đọc được của SKU: tên sản phẩm kèm quy cách; chưa có tên thì chính mã. */
export function skuLabel(option: Pick<CustomerSku, "sku" | "name">): string {
  return option.name?.trim() || option.sku;
}

/**
 * Ô SKU của một dòng trong bảng dòng hàng (14 §4.1 bước 2: Sale chọn SKU riêng của chính khách này). Gõ tên hoặc mã để
 * tìm (R1); trong ô là tên sản phẩm (R3). Chỉ đọc khi:
 * - khách chỉ có đúng một SKU báo giá được (R6) — dòng được điền SKU đó;
 * - dòng đến từ yêu cầu báo giá của khách (F2, 03/12/2026): khách đã chốt thiết kế, Sale chỉ sửa số thùng và giá.
 * Nhãn là tiêu đề cột; ô mang nhãn riêng theo số dòng cho trình đọc màn hình.
 */
export function QuoteSkuField({
  id,
  lineNo,
  value,
  onChange,
  onBlur,
  options,
  readOnly,
  locked = false,
  error,
}: {
  id: string;
  lineNo: number;
  value: string;
  onChange: (sku: string) => void;
  onBlur?: () => void;
  /** Các SKU còn chọn được cho dòng này (đã bỏ SKU ở dòng khác: BE mỗi SKU chỉ một dòng). */
  options: readonly CustomerSku[];
  /** SKU hiện chỉ đọc (khách chỉ có một SKU), hoặc `null`. */
  readOnly: CustomerSku | null;
  /** F2: SKU của dòng lấy từ yêu cầu báo giá — không đổi được. */
  locked?: boolean;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const chosen = options.find((option) => option.sku === value);
  const ariaLabel = `${L.label} dòng ${lineNo}`;

  if (locked || readOnly) {
    const shown = readOnly ?? chosen ?? { sku: value, name: null };
    return (
      // Two lines, the height of an input (h-9): the name, then the code and the badge; each cut with "…" and whole in
      // the tooltip, so every row of the table stays one height (owner 06/12/2026).
      <div
        id={id}
        role="group"
        aria-label={ariaLabel}
        className="flex h-9 min-w-0 flex-col justify-center"
      >
        <p
          className="text-ink-primary truncate text-sm leading-5 font-medium"
          title={skuLabel(shown)}
        >
          {skuLabel(shown)}
        </p>
        <p className="flex min-w-0 items-center gap-1.5 text-xs leading-4">
          <span className={`text-ink-secondary truncate ${MONO}`} title={shown.sku}>
            {shown.sku}
          </span>
          {locked && (
            <span title={QUOTE_FORM_LABELS.skuLocked} className="shrink-0">
              <StatusTag>
                <Lock className="size-2.5" aria-hidden="true" />
                <span aria-hidden="true">{QUOTE_FORM_LABELS.skuLockedBadge}</span>
                <span className="sr-only">{QUOTE_FORM_LABELS.skuLocked}</span>
              </StatusTag>
            </span>
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-1">
      <InputCombobox
        id={id}
        open={open}
        onOpenChange={setOpen}
        displayValue={chosen ? skuLabel(chosen) : value}
        placeholder={L.placeholder}
        searchPlaceholder={L.search}
        ariaLabel={ariaLabel}
        hasError={!!error}
        describedBy={error ? `${id}-error` : undefined}
        onBlur={onBlur}
      >
        <CommandList>
          <CommandEmpty className={`text-ink-tertiary ${STATUS_ROW} text-left`}>
            {L.none}
          </CommandEmpty>
          <CommandGroup>
            {options.map((option) => (
              <CommandItem
                key={option.id}
                value={option.sku}
                keywords={[skuLabel(option)]}
                onSelect={() => {
                  onChange(option.sku);
                  setOpen(false);
                }}
                className={`${COMBOBOX_ITEM_CLASS} flex-col items-start gap-0`}
              >
                <span className="text-ink-primary text-[0.8125rem] font-medium">
                  {skuLabel(option)}
                </span>
                <span className={`text-ink-tertiary text-xs ${MONO}`}>{option.sku}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </InputCombobox>
      {error && (
        <p id={`${id}-error`} className="text-danger text-xs" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
