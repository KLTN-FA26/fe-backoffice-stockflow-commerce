"use client";

import { useState } from "react";

import { CHAT_MENTION_DEBOUNCE_MS, CHAT_MENTION_LABELS } from "@/constants";
import { CHAT_ASK_INTERNAL_LABELS as L } from "@/constants/labels-chat-actions";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { COMBOBOX_ITEM_CLASS, InputCombobox } from "@/components/shared/InputCombobox";
import { CommandGroup, CommandItem, CommandList } from "@/components/ui/command";

import { useConsultees } from "../../queries-workspace";

import type { Consultee } from "../../schemas";

const NOTE = "text-ink-tertiary px-3 py-2 text-xs";

/** Consultees grouped by their first role's name (Kế toán, Quản lý kho…), the BE's order kept inside a group. */
function byRole(people: readonly Consultee[]): [string, Consultee[]][] {
  const groups = new Map<string, Consultee[]>();
  for (const person of people) {
    const role = person.roles[0]?.name ?? "";
    groups.set(role, [...(groups.get(role) ?? []), person]);
  }
  return [...groups.entries()];
}

/**
 * D4: the colleague asked — any active holder of `chat-internal-requests:UPDATE` but the caller (`GET
 * /chat/consultees`, the BE filters by `q`). A person, never a team (O3).
 */
export function ConsulteeCombobox({
  id,
  value,
  onChange,
  error,
}: {
  id: string;
  value: Consultee | null;
  onChange: (person: Consultee | null) => void;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const q = useDebouncedValue(search, CHAT_MENTION_DEBOUNCE_MS).trim();
  const people = useConsultees(q, open);
  const stale = search.trim() !== q || people.isFetching;
  return (
    <InputCombobox
      id={id}
      open={open}
      onOpenChange={setOpen}
      displayValue={value ? value.name : ""}
      placeholder={L.personPlaceholder}
      searchPlaceholder={L.personSearch}
      ariaLabel={L.person}
      search={search}
      onSearchChange={setSearch}
      shouldFilter={false}
      hasError={!!error}
      describedBy={error ? `${id}-error` : undefined}
      onClear={() => onChange(null)}
    >
      <CommandList>
        {!people.data ? (
          <p className={NOTE}>{people.isError ? L.noPerson : CHAT_MENTION_LABELS.searching}</p>
        ) : people.data.length === 0 ? (
          <p className={NOTE}>{L.noPerson}</p>
        ) : (
          byRole(people.data).map(([role, members]) => (
            <CommandGroup key={role || "-"} heading={role || undefined}>
              {members.map((person) => (
                <CommandItem
                  key={person.id}
                  value={person.id}
                  disabled={stale}
                  className={COMBOBOX_ITEM_CLASS}
                  onSelect={() => {
                    onChange(person);
                    setOpen(false);
                  }}
                >
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate">{person.name}</span>
                    <span className="text-ink-tertiary truncate text-xs">
                      {person.roles.map((r) => r.name).join(" · ")}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          ))
        )}
      </CommandList>
    </InputCombobox>
  );
}
