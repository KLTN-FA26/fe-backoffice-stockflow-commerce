"use client";

import { useState } from "react";

import { CHAT_MENTION_DEBOUNCE_MS } from "@/constants";
import { CHAT_ATTACH_LABELS as L } from "@/constants/labels-chat-actions";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { COMBOBOX_ITEM_CLASS, InputCombobox } from "@/components/shared/InputCombobox";
import { CommandGroup, CommandItem, CommandList } from "@/components/ui/command";

import { chatErrorMessage } from "../../mutations";
import { useDocuments } from "../../queries-workspace";
import { contextStatusLabel } from "../../selectors";

import type { ChatAttachableContext } from "@/constants";
import type { ChatConversation, DocumentCandidate } from "../../schemas";

const NOTE = "text-ink-tertiary px-3 py-2 text-xs";

/**
 * D12.6: the customer's documents of one kind, searched by the BE (`q`); those already attached are left out.
 * Number / name mono on top, status in words below.
 */
export function DocumentPicker({
  conversation,
  kind,
  value,
  onChange,
}: {
  conversation: ChatConversation;
  kind: ChatAttachableContext;
  value: DocumentCandidate | null;
  onChange: (document: DocumentCandidate | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const q = useDebouncedValue(search, CHAT_MENTION_DEBOUNCE_MS).trim();
  const documents = useDocuments(conversation.customerId, kind, q, open);
  const attached = new Set(conversation.contexts.map((c) => `${c.kind}:${c.refId}`));
  const rows = (documents.data ?? []).filter((d) => !attached.has(`${d.kind}:${d.refId}`));
  return (
    <InputCombobox
      id="attach-document"
      open={open}
      onOpenChange={setOpen}
      displayValue={value?.label ?? ""}
      placeholder={L.placeholder}
      searchPlaceholder={L.search}
      ariaLabel={L.document}
      search={search}
      onSearchChange={setSearch}
      shouldFilter={false}
      onClear={() => onChange(null)}
    >
      <CommandList>
        {!documents.data ? (
          <p className={NOTE}>
            {documents.isError ? chatErrorMessage(documents.error) : L.loading}
          </p>
        ) : rows.length === 0 ? (
          <p className={NOTE}>{L.none}</p>
        ) : (
          <CommandGroup>
            {rows.map((document) => (
              <CommandItem
                key={document.refId}
                value={document.refId}
                className={COMBOBOX_ITEM_CLASS}
                onSelect={() => {
                  onChange(document);
                  setOpen(false);
                }}
              >
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-[family-name:var(--font-mono)]">
                    {document.label}
                  </span>
                  {document.status && (
                    <span className="text-ink-tertiary truncate text-xs">
                      {contextStatusLabel(document.kind, document.status)}
                    </span>
                  )}
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </InputCombobox>
  );
}
