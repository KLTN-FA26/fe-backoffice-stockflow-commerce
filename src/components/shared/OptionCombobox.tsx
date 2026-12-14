"use client";

import { useState } from "react";

import { limitComboboxOptions } from "@/components/shared/combobox-options";
import {
  COMBOBOX_ITEM_CLASS,
  ComboboxMoreHint,
  InputCombobox,
} from "@/components/shared/InputCombobox";
import { CommandEmpty, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";

const NOTE = "text-ink-tertiary px-3 py-2 text-xs";

/**
 * One choice: what the box shows, an optional second line, a short mark at the end of the row (≤ 3 words, e.g. "Chưa
 * ghim"), and extra words the search matches (unaccented names…). `disabled` keeps the row visible but not pickable — the
 * `tag` should say why.
 */
export interface ComboOption {
  value: string;
  label: string;
  detail?: string;
  tag?: string;
  keywords?: readonly string[];
  disabled?: boolean;
}

export interface OptionComboboxText {
  ariaLabel: string;
  placeholder: string;
  search: string;
  loading: string;
  empty: string;
  failed: string;
  retry: string;
}

/**
 * Pick one item of a list loaded in the browser (VN provinces / wards, warehouses, an address book…) on the shared
 * `InputCombobox` (shared-components: typed straight into the box, at most `COMBOBOX_MAX_ROWS` rows + "Còn N kết quả",
 * matched without accents through `limitComboboxOptions`). Each row is two-tier (name / detail). A failed load offers a
 * retry inside the list; `onOpen` lets a caller fetch the list only once the user opens the box. No business rule and
 * no data of its own: the caller passes the options and maps a value to what it means.
 */
export function OptionCombobox({
  id,
  text,
  displayValue,
  options,
  loading = false,
  failed = false,
  onRetry,
  onSelect,
  onClear,
  onOpen,
  disabled,
  hasError,
  describedBy,
  openOnClick,
}: {
  id: string;
  text: OptionComboboxText;
  displayValue: string;
  options: readonly ComboOption[];
  loading?: boolean;
  failed?: boolean;
  onRetry?: () => void;
  onSelect: (value: string) => void;
  onClear?: () => void;
  onOpen?: () => void;
  disabled?: boolean;
  hasError?: boolean;
  describedBy?: string;
  openOnClick?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { visible, hidden } = limitComboboxOptions(options, search, (option) => [
    option.label,
    ...(option.detail ? [option.detail] : []),
    ...(option.keywords ?? []),
  ]);
  return (
    <InputCombobox
      id={id}
      openOnClick={openOnClick}
      open={open}
      onOpenChange={(next) => {
        if (next) onOpen?.();
        setOpen(next);
      }}
      displayValue={displayValue}
      placeholder={text.placeholder}
      searchPlaceholder={text.search}
      ariaLabel={text.ariaLabel}
      search={search}
      onSearchChange={setSearch}
      shouldFilter={false}
      disabled={disabled}
      hasError={hasError}
      describedBy={describedBy}
      onClear={onClear}
    >
      <CommandList>
        {failed ? (
          <CommandItem
            value="retry"
            forceMount
            className={COMBOBOX_ITEM_CLASS}
            onSelect={() => onRetry?.()}
          >
            {`${text.failed} ${text.retry}`}
          </CommandItem>
        ) : loading ? (
          <p className={NOTE}>{text.loading}</p>
        ) : (
          <>
            <CommandEmpty className={NOTE}>{text.empty}</CommandEmpty>
            <CommandGroup>
              {visible.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                  className={COMBOBOX_ITEM_CLASS}
                  onSelect={() => {
                    onSelect(option.value);
                    setSearch("");
                    setOpen(false);
                  }}
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-ink-primary truncate font-medium">{option.label}</span>
                    {option.detail && (
                      <span className="text-ink-secondary truncate text-xs">{option.detail}</span>
                    )}
                  </span>
                  {option.tag && (
                    <span className="text-ink-tertiary shrink-0 text-xs">{option.tag}</span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
      {hidden > 0 && <ComboboxMoreHint remaining={hidden} />}
    </InputCombobox>
  );
}
