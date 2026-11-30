"use client";

import { useState } from "react";

import { PRODUCTION_LABELS } from "@/constants";

import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { COMBOBOX_ITEM_CLASS, InputCombobox } from "@/components/shared/InputCombobox";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import { CommandEmpty, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";

import type { ProducerRef } from "@/lib/references/producer-options";

const L = PRODUCTION_LABELS.drawUp;
/** Quá ngần này đơn vị thì Select cuộn dài khó dò → ô chọn gõ để tìm (R1). */
const SEARCHABLE_FROM = 10;

const producerText = (producer: ProducerRef) => `${producer.code} · ${producer.name}`;

/** Chọn đơn vị sản xuất: ≤ 10 đơn vị là Select, nhiều hơn là ô gõ tìm theo mã / tên. */
export function ProducerField({
  producers,
  value,
  onChange,
}: {
  producers: readonly ProducerRef[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  if (producers.length <= SEARCHABLE_FROM) {
    return (
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id="draw-up-producer" className={FORM_SELECT_CLASS} autoFocus>
          <SelectValue placeholder={PRODUCTION_LABELS.edit.producerPlaceholder} />
        </SelectTrigger>
        <TitledSelectContent title={L.producer}>
          {producers.map((producer) => (
            <SelectItem key={producer.id} value={producer.id}>
              {producerText(producer)}
            </SelectItem>
          ))}
        </TitledSelectContent>
      </Select>
    );
  }
  const picked = producers.find((producer) => producer.id === value);
  return (
    <InputCombobox
      id="draw-up-producer"
      open={open}
      onOpenChange={setOpen}
      displayValue={picked ? producerText(picked) : ""}
      placeholder={PRODUCTION_LABELS.edit.producerPlaceholder}
      searchPlaceholder={L.producerSearch}
      ariaLabel={L.producer}
      autoFocus
    >
      <CommandList>
        <CommandEmpty>{L.producerNoMatch}</CommandEmpty>
        <CommandGroup>
          {producers.map((producer) => (
            <CommandItem
              key={producer.id}
              value={producerText(producer)}
              className={COMBOBOX_ITEM_CLASS}
              onSelect={() => {
                onChange(producer.id);
                setOpen(false);
              }}
            >
              {producerText(producer)}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </InputCombobox>
  );
}
