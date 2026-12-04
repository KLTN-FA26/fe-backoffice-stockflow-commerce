"use client";

import { ListChecks } from "lucide-react";
import { useState } from "react";

import { MOVE_LABELS } from "@/constants/move";

import { limitComboboxOptions } from "@/components/shared/combobox-options";
import {
  COMBOBOX_ITEM_CLASS,
  ComboboxMoreHint,
  InputCombobox,
} from "@/components/shared/InputCombobox";
import { Button } from "@/components/ui/button";
import { CommandEmpty, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";

const MONO = "font-[family-name:var(--font-mono)]";

/**
 * Ô "Chuyển tới" của một dòng (docs 11 §4.1 bước 2): gõ mã (chữ gõ là giá trị — BE vẫn kiểm) hoặc chọn trong các vị trí
 * dùng được của kho. Không gợi ý bin: chuyển nội bộ chỉ ghi thùng đi từ chỗ nào sang chỗ nào để đối chiếu khi kiểm lại.
 * `onApplyToEmpty` đặt cùng đích cho các dòng chưa có — trường hợp dọn nhiều thùng về một chỗ.
 */
export function DestinationCell({
  lpn,
  value,
  options,
  problem,
  disabled,
  onOpen,
  onChange,
  onApplyToEmpty,
}: {
  lpn: string;
  value: string;
  options: readonly string[];
  problem: string | null;
  disabled: boolean;
  onOpen: () => void;
  onChange: (code: string) => void;
  /** Có khi dòng đã có đích và còn dòng khác chưa có. */
  onApplyToEmpty?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const { visible, hidden } = limitComboboxOptions(options, value, (code) => code);
  const choose = (code: string) => {
    onChange(code);
    setOpen(false);
  };
  return (
    <div className="min-w-56 space-y-1">
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <InputCombobox
            open={open}
            onOpenChange={(next) => {
              setOpen(next);
              if (next) onOpen();
            }}
            displayValue={value}
            placeholder={MOVE_LABELS.toLocationPlaceholder}
            searchPlaceholder={MOVE_LABELS.toLocationPlaceholder}
            ariaLabel={MOVE_LABELS.toLocationFor(lpn)}
            search={value}
            onSearchChange={onChange}
            shouldFilter={false}
            freeText
            mono
            disabled={disabled}
            hasError={Boolean(problem)}
            onClear={() => onChange("")}
          >
            <CommandList>
              <CommandEmpty className="text-ink-tertiary px-3 py-2 text-[0.8125rem]">
                {MOVE_LABELS.toLocationNone}
              </CommandEmpty>
              <CommandGroup>
                {visible.map((code) => (
                  <CommandItem
                    key={code}
                    value={code}
                    className={`${COMBOBOX_ITEM_CLASS} ${MONO}`}
                    onSelect={() => choose(code)}
                  >
                    {code}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
            <ComboboxMoreHint remaining={hidden} />
          </InputCombobox>
        </div>
        {onApplyToEmpty && (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="size-8 shrink-0"
            disabled={disabled}
            aria-label={MOVE_LABELS.applyToEmpty(value)}
            title={MOVE_LABELS.applyToEmpty(value)}
            onClick={onApplyToEmpty}
          >
            <ListChecks className="text-dot-info size-3.5" />
          </Button>
        )}
      </div>
      {problem && (
        <p role="alert" className="text-danger text-xs">
          {problem}
        </p>
      )}
    </div>
  );
}
