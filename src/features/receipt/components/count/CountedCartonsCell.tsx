"use client";

import { useState } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { X } from "lucide-react";

import { RECEIPT_COUNT_LABELS } from "@/constants";
import { SlideOverPanel } from "@/components/shared/SlideOverPanel";
import { Button } from "@/components/ui/button";

import type { ReceiptCountFormValues } from "@/features/receipt/types";

const C = RECEIPT_COUNT_LABELS.count;

/**
 * Thùng đã dán nhãn của một dòng: trong bảng chỉ ghi số thùng và nút "Xem thùng" (một dòng có thể tới hàng chục mã, xếp
 * hết ra thì đẩy nút Lưu xuống dưới). Mã thùng nằm trong panel; bấm một mã để bỏ thùng đó → Void khi lưu, bấm lại để giữ.
 */
export function CountedCartonsCell({
  index,
  row,
}: {
  index: number;
  row: ReceiptCountFormValues["rows"][number];
}) {
  const { control } = useFormContext<ReceiptCountFormValues>();
  const [open, setOpen] = useState(false);
  const kept = row.existing.filter((carton) => carton.keep).length;
  const dropped = row.existing.length - kept;
  const count = C.cartonCount(kept, dropped);

  return (
    <div className="flex items-center gap-3 whitespace-nowrap">
      <span className="text-ink-primary font-medium tabular-nums">{count}</span>
      <Button
        type="button"
        variant="link"
        size="sm"
        aria-label={C.viewCartonsAria(row.sku)}
        onClick={() => setOpen(true)}
        className="h-auto p-0 text-[0.8125rem]"
      >
        {C.viewCartons}
      </Button>
      <SlideOverPanel
        open={open}
        onClose={() => setOpen(false)}
        monoTitle
        title={row.sku}
        subtitle={count}
      >
        {dropped > 0 && <p className="text-ink-tertiary mb-3 text-xs">{C.voidHint}</p>}
        <div className="flex flex-wrap gap-1.5">
          {row.existing.map((carton, j) => (
            <Controller
              key={carton.lpn}
              control={control}
              name={`rows.${index}.existing.${j}.keep`}
              render={({ field }) => (
                <button
                  type="button"
                  aria-pressed={field.value}
                  aria-label={
                    field.value ? C.removeCarton(carton.lpn) : C.restoreCarton(carton.lpn)
                  }
                  onClick={() => field.onChange(!field.value)}
                  className={`border-border-default focus-visible:ring-brand/30 inline-flex items-center gap-1 rounded-[var(--r-sm)] border px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-xs focus-visible:ring-2 focus-visible:outline-none ${
                    field.value
                      ? "bg-bg-surface text-ink-primary"
                      : "bg-bg-muted text-ink-tertiary line-through"
                  }`}
                >
                  {carton.lpn}
                  <X aria-hidden className="size-3" />
                </button>
              )}
            />
          ))}
        </div>
      </SlideOverPanel>
    </div>
  );
}
