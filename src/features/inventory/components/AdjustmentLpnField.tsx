"use client";

import { cn } from "cn";
import { useState } from "react";

import { INVENTORY_LABELS } from "@/constants/inventory";
import { CARTON_SEARCH_MIN } from "@/constants/labels-inventory-cartons";
import { COMBOBOX_MAX_ROWS } from "@/constants/numbers";

import {
  ComboboxMoreHint,
  COMBOBOX_ITEM_CLASS,
  InputCombobox,
} from "@/components/shared/InputCombobox";
import { CommandEmpty, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";

import { useCartonLookup } from "../carton-queries";
import { AdjustmentLpnPreview } from "./AdjustmentLpnPreview";

const MONO = "font-[family-name:var(--font-mono)]";
const L = INVENTORY_LABELS;

/**
 * Ô LPN của phiếu điều chỉnh: gõ một phần LPN để tìm thùng (BE `q`, từ 3 ký tự) và chọn, hoặc gõ đủ mã rồi chọn
 * "Dùng LPN …" — thùng đã mất (nạp lại) có thể không còn trong danh sách, BE kiểm khi gửi.
 */
export function AdjustmentLpnField({
  value,
  onChange,
  onBlur,
  hasError,
}: {
  value: string;
  onChange: (lpn: string) => void;
  onBlur: () => void;
  hasError: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(value);
  // Thùng đã chọn / đã điền sẵn → tra chi tiết để người nhập thấy đúng thùng trước khi gửi
  const [picked, setPicked] = useState(value);
  const typed = search.trim().toUpperCase();
  const canSearch = typed.length >= CARTON_SEARCH_MIN;
  const query = useCartonLookup({ page: 0, size: COMBOBOX_MAX_ROWS, q: typed }, open && canSearch);
  const items = canSearch ? (query.data?.items ?? []) : [];
  const exact = items.some((item) => item.lpn.toUpperCase() === typed);
  const pick = (lpn: string) => {
    setSearch(lpn);
    setPicked(lpn);
    onChange(lpn);
    setOpen(false);
  };
  return (
    <>
      <InputCombobox
        id="adjustment-lpn"
        open={open}
        onOpenChange={setOpen}
        displayValue={search}
        placeholder={L.lpnPlaceholder}
        searchPlaceholder={L.lpnPlaceholder}
        ariaLabel={L.lpn}
        search={search}
        onSearchChange={(next) => {
          setSearch(next);
          setPicked("");
          // Gõ tay cũng là giá trị — không bắt buộc phải chọn trong danh sách
          onChange(next.trim().toUpperCase());
        }}
        shouldFilter={false}
        freeText
        mono
        autoFocus
        hasError={hasError}
        describedBy="lpn-error"
        onBlur={onBlur}
        onClear={search ? () => pick("") : undefined}
      >
        <CommandList>
          {typed && !exact && (
            <CommandGroup>
              <CommandItem
                value={`use-${typed}`}
                className={cn(COMBOBOX_ITEM_CLASS, MONO)}
                onSelect={() => pick(typed)}
              >
                {L.lpnUse(typed)}
              </CommandItem>
            </CommandGroup>
          )}
          {!canSearch ? (
            <p className="text-ink-tertiary px-3 py-2 text-xs">
              {L.lpnTypeMore(CARTON_SEARCH_MIN)}
            </p>
          ) : query.isLoading ? (
            <p className="text-ink-tertiary px-3 py-2 text-xs">{L.lpnLoading}</p>
          ) : (
            <CommandEmpty className="text-ink-tertiary px-3 py-2 text-[0.8125rem]">
              {L.lpnNone}
            </CommandEmpty>
          )}
          {items.length > 0 && (
            <CommandGroup>
              {items.map((item) => (
                <CommandItem
                  key={item.lpn}
                  value={item.lpn}
                  className={COMBOBOX_ITEM_CLASS}
                  onSelect={() => pick(item.lpn)}
                >
                  <span className="flex min-w-0 flex-col">
                    <span className={cn(MONO, "text-ink-primary font-medium")}>{item.lpn}</span>
                    <span className="text-ink-tertiary truncate text-xs">
                      {[item.sku, item.lotNumber, item.locationCode].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
        <ComboboxMoreHint
          remaining={Math.max((query.data?.totalElements ?? 0) - items.length, 0)}
        />
      </InputCombobox>
      <AdjustmentLpnPreview lpn={picked} />
    </>
  );
}
