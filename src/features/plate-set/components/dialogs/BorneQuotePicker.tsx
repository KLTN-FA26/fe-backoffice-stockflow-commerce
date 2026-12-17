"use client";

import { useState } from "react";

import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

import {
  COMBOBOX_ITEM_CLASS,
  ComboboxMoreHint,
  InputCombobox,
} from "@/components/shared/InputCombobox";
import { CommandGroup, CommandItem, CommandList } from "@/components/ui/command";

import { useBorneQuoteSearch } from "../../quote-lookup";

import type { QuoteRef } from "../../quote-lookup";

const SEARCH_DEBOUNCE_MS = 300;
const STATUS_ROW = "text-ink-tertiary text-[0.8125rem] px-3 py-2";

/** Ô tìm báo giá đã gửi / đã chấp nhận (dáng `OrderPicker`); chỉ báo báo giá đã chọn cho caller. */
export function BorneQuotePicker({
  id,
  onSelect,
}: {
  id: string;
  onSelect: (quote: QuoteRef) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const debounced = useDebouncedValue(q, SEARCH_DEBOUNCE_MS);
  const search = useBorneQuoteSearch(debounced, open);
  const items = search.data?.items ?? [];
  const remaining = (search.data?.total ?? 0) - items.length;
  const label = PLATE_SET_LABELS.dialog.borneQuotePick;
  return (
    <InputCombobox
      id={id}
      open={open}
      onOpenChange={setOpen}
      displayValue=""
      placeholder={label}
      searchPlaceholder={label}
      ariaLabel={label}
      search={q}
      onSearchChange={setQ}
      shouldFilter={false}
    >
      <CommandList>
        {search.isSuccess && items.length === 0 && (
          <p className={STATUS_ROW}>{PLATE_SET_LABELS.optionEmpty}</p>
        )}
        {items.length > 0 && (
          <CommandGroup>
            {items.map((quote) => (
              <CommandItem
                key={quote.id}
                value={quote.id}
                onSelect={() => {
                  onSelect(quote);
                  setQ("");
                  setOpen(false);
                }}
                className={COMBOBOX_ITEM_CLASS}
              >
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-ink-primary truncate font-mono font-medium">
                    {quote.quoteNumber}
                  </span>
                  {quote.customerName && (
                    <span className="text-ink-tertiary truncate text-xs">{quote.customerName}</span>
                  )}
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
      {items.length > 0 && remaining > 0 && <ComboboxMoreHint remaining={remaining} />}
    </InputCombobox>
  );
}
