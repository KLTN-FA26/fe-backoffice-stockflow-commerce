"use client";

import { useState } from "react";
import { cn } from "cn";

import { MOVE_LABELS } from "@/constants/move";

import { useWorkspaceWarehouse } from "@/lib/workspace";

import {
  ComboboxMoreHint,
  COMBOBOX_ITEM_CLASS,
  InputCombobox,
} from "@/components/shared/InputCombobox";
import { CommandEmpty, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";

import { useCartonOptions } from "../queries";
import { normalizeLpn } from "../selectors";

import type { ScanFeedback } from "../use-carton-scan";

const MONO = "font-[family-name:var(--font-mono)]";
const FEEDBACK_TEXT: Record<ScanFeedback["tone"], string> = {
  positive: "text-positive-ink",
  danger: "text-danger",
  info: "text-ink-secondary",
};

/**
 * Ô LPN của một dòng trống trong bảng lệnh (docs 11 §4.1 bước 1), như ô bảng tính: gõ để tìm thùng trong kho của tab
 * (theo một phần LPN) và chọn, hoặc gõ đủ mã rồi chọn "Dùng LPN …". Chọn xong dòng tra thùng rồi thành dòng thật; bị từ
 * chối (sai kho, giữ cho đơn, không trong kho…) thì lý do hiện ngay dưới ô.
 */
export function LpnCell({
  row,
  pending,
  disabled,
  feedback,
  onPick,
}: {
  /** Số thứ tự dòng (nhãn đọc màn hình). */
  row: number;
  pending: boolean;
  disabled: boolean;
  feedback: ScanFeedback | null;
  onPick: (lpn: string) => void;
}) {
  const warehouse = useWorkspaceWarehouse();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const options = useCartonOptions(warehouse.id, search, open);
  const typed = normalizeLpn(search);
  const exact = options.items.some((item) => normalizeLpn(item.lpn) === typed);
  const pick = (lpn: string) => {
    setOpen(false);
    setSearch("");
    onPick(lpn);
  };
  return (
    <div className="min-w-52 space-y-1">
      <InputCombobox
        open={open}
        onOpenChange={setOpen}
        displayValue={search}
        placeholder={MOVE_LABELS.lpnPick}
        searchPlaceholder={MOVE_LABELS.lpnPick}
        ariaLabel={MOVE_LABELS.lpnFor(row)}
        search={search}
        onSearchChange={setSearch}
        shouldFilter={false}
        freeText
        mono
        disabled={disabled || pending}
        hasError={feedback?.tone === "danger"}
        onClear={search ? () => setSearch("") : undefined}
      >
        <CommandList>
          {/* Nhập tay: mã gõ không có trong danh sách vẫn dùng được — tra thùng khi chọn */}
          {typed && !exact && (
            <CommandGroup>
              <CommandItem
                value={`use-${typed}`}
                className={cn(COMBOBOX_ITEM_CLASS, MONO)}
                onSelect={() => pick(typed)}
              >
                {MOVE_LABELS.lpnUse(typed)}
              </CommandItem>
            </CommandGroup>
          )}
          {options.isLoading ? (
            <p className="text-ink-tertiary px-3 py-2 text-xs">{MOVE_LABELS.lpnLoading}</p>
          ) : (
            <CommandEmpty className="text-ink-tertiary px-3 py-2 text-[0.8125rem]">
              {MOVE_LABELS.lpnNone}
            </CommandEmpty>
          )}
          {options.items.length > 0 && (
            <CommandGroup>
              {options.items.map((item) => (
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
        <ComboboxMoreHint remaining={Math.max(options.total - options.items.length, 0)} />
      </InputCombobox>
      {feedback && feedback.tone !== "positive" && (
        <p
          role={feedback.tone === "danger" ? "alert" : "status"}
          className={cn("text-xs", FEEDBACK_TEXT[feedback.tone])}
        >
          {feedback.text}
        </p>
      )}
    </div>
  );
}
