"use client";

import { useState } from "react";

import { MOVE_LABELS } from "@/constants/move";

import { limitComboboxOptions } from "@/components/shared/combobox-options";
import {
  COMBOBOX_ITEM_CLASS,
  ComboboxMoreHint,
  InputCombobox,
} from "@/components/shared/InputCombobox";
import { CommandEmpty, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";
import { Label } from "@/components/ui/label";

import type { UseFormReturn } from "react-hook-form";
import type { MoveCreateInput } from "../types";

const ID = "move-toLocation";

/**
 * Ô quét / gõ mã vị trí đích (docs 11 §4.1 bước 2) — đường thay cho bấm bản đồ. Combobox gõ thẳng (InputCombobox): danh
 * sách gợi ý các vị trí dùng được của kho (không khu tập kết, khác vị trí hiện tại của các thùng), tối đa 10 dòng + "Còn
 * N". Chữ gõ / quét là giá trị (`freeText`) — như ô cũ, BE vẫn kiểm mã. `problem` là lỗi chéo với danh sách thùng (thùng đã ở sẵn đích).
 */
export function MoveFields({
  form,
  destinations,
  problem,
  value,
  disabled,
  onPick,
}: {
  form: UseFormReturn<MoveCreateInput>;
  destinations: readonly string[];
  problem: string | null;
  value: string;
  disabled: boolean;
  onPick: (code: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const message = form.formState.errors.toLocation?.message ?? problem ?? undefined;
  // Chữ gõ / quét CHÍNH là giá trị (freeText): danh sách chỉ gợi ý — không tải được danh mục vị trí vẫn nhập được mã
  const { visible, hidden } = limitComboboxOptions(destinations, value, (code) => code);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={ID} className="text-ink-secondary text-xs font-medium">
        {MOVE_LABELS.toLocationScan}
      </Label>
      <InputCombobox
        id={ID}
        open={open}
        onOpenChange={setOpen}
        displayValue={value}
        placeholder={MOVE_LABELS.toLocationPlaceholder}
        searchPlaceholder={MOVE_LABELS.toLocationPlaceholder}
        ariaLabel={MOVE_LABELS.toLocationScan}
        search={value}
        onSearchChange={onPick}
        shouldFilter={false}
        freeText
        mono
        disabled={disabled}
        hasError={Boolean(message)}
        describedBy={`${ID}-error ${ID}-help`}
        onClear={() => onPick("")}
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
                className={`${COMBOBOX_ITEM_CLASS} font-[family-name:var(--font-mono)]`}
                onSelect={() => {
                  onPick(code);
                  setOpen(false);
                }}
              >
                {code}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
        <ComboboxMoreHint remaining={hidden} />
      </InputCombobox>
      <p id={`${ID}-help`} className="text-ink-tertiary text-xs">
        {MOVE_LABELS.toLocationHelp}
      </p>
      <p id={`${ID}-error`} role={message ? "alert" : undefined} className="text-danger text-sm">
        {message}
      </p>
    </div>
  );
}
