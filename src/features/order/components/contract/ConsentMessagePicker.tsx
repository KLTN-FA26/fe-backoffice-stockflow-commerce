"use client";

import { useState } from "react";

import { WINDOW_CHANGE_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { limitComboboxOptions } from "@/components/shared/combobox-options";
import {
  COMBOBOX_ITEM_CLASS,
  ComboboxMoreHint,
  InputCombobox,
} from "@/components/shared/InputCombobox";
import { CommandEmpty, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";

import type { UseQueryResult } from "@tanstack/react-query";
import type { ConsentMessage } from "../../delivery-window-api";

/** The picker's generic words (search, empty list, attachment-only message) are the window evidence's. */
const W = WINDOW_CHANGE_LABELS.message;
const NOTE = "text-ink-tertiary px-3 py-1.5 text-xs";
const PREVIEW_CHARS = 90;

const oneLine = (text: string): string => text.replace(/\s+/g, " ").trim();
const preview = (text: string): string =>
  text.length > PREVIEW_CHARS ? `${text.slice(0, PREVIEW_CHARS - 1)}…` : text;
const messageLabel = (message: Pick<ConsentMessage, "text">): string =>
  preview(oneLine(message.text ?? "")) || W.attachmentOnly;

/**
 * Picks one of the customer's own chat messages as their consent (AC2 for the address change, HOP-DONG-API-2 §C3) on
 * `InputCombobox`: type to search (text, subject, time) or open with the arrow; two lines per option; at most 10 rows.
 * Never shows nor asks for a message id. The list is the BE's (only messages it accepts), so a pick can be sent.
 */
export function ConsentMessagePicker({
  id,
  label,
  messages,
  value,
  onChange,
  hasError,
  describedBy,
}: {
  id: string;
  label: string;
  messages: UseQueryResult<ConsentMessage[]>;
  /** The chosen message id ("" = none). */
  value: string;
  onChange: (messageId: string) => void;
  hasError?: boolean;
  describedBy?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const all = messages.data ?? [];
  const picked = all.find((message) => message.messageId === value);
  const { visible, hidden } = limitComboboxOptions(all, search, (message) => [
    message.text ?? "",
    message.subject ?? "",
    formatDateTime(message.sentAt),
  ]);
  const showEmpty = !messages.isPending && !messages.isError && all.length === 0;

  return (
    <>
      <InputCombobox
        id={id}
        open={open}
        onOpenChange={setOpen}
        displayValue={picked ? messageLabel(picked) : ""}
        placeholder={W.placeholder}
        searchPlaceholder={W.searchPlaceholder}
        ariaLabel={label}
        hasError={hasError}
        describedBy={describedBy}
        search={search}
        onSearchChange={setSearch}
        shouldFilter={false}
        onClear={() => onChange("")}
      >
        <CommandList>
          {messages.isPending ? (
            <p className={NOTE}>{W.loading}</p>
          ) : (
            <>
              {messages.isError && (
                <CommandItem
                  value="retry"
                  forceMount
                  className={COMBOBOX_ITEM_CLASS}
                  onSelect={() => void messages.refetch()}
                >
                  {W.loadError}
                </CommandItem>
              )}
              {!messages.isError && <CommandEmpty>{W.noMatch}</CommandEmpty>}
              <CommandGroup>
                {visible.map((message) => (
                  <CommandItem
                    key={message.messageId}
                    value={message.messageId}
                    className={COMBOBOX_ITEM_CLASS}
                    onSelect={() => {
                      onChange(message.messageId);
                      setSearch("");
                      setOpen(false);
                    }}
                  >
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate">{messageLabel(message)}</span>
                      <span className="text-ink-tertiary truncate text-xs tabular-nums">
                        {W.optionMeta(formatDateTime(message.sentAt), message.subject ?? null)}
                      </span>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}
        </CommandList>
        {hidden > 0 && <ComboboxMoreHint remaining={hidden} />}
      </InputCombobox>
      {showEmpty && (
        <p id={`${id}-empty`} role="status" className="text-ink-tertiary text-xs">
          {W.empty}
        </p>
      )}
    </>
  );
}
