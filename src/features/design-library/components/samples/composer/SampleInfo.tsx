"use client";

import { useId } from "react";

import {
  LIBRARY_SAMPLE_LABELS as S,
  SAMPLE_FAMILIES,
  SAMPLE_FAMILY_LABELS,
  SAMPLE_LAYOUT_LABELS,
  SAMPLE_LAYOUTS,
  SAMPLE_LIMITS,
} from "@/constants";

import {
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { FIELD_LABEL_CLASS, fieldA11y, FormField } from "@/components/shared/FormField";
import { FormSelect } from "@/components/shared/FormSelect";
import { TextField } from "@/components/shared/TextField";
import { Checkbox } from "@/components/ui/checkbox";

import { PartNumberField } from "../../editor/PartNumberField";

import type { SampleFamily, SampleLayout } from "@/constants";
import type { ComposerState } from "./useSampleComposer";

const PLACE = { min: 0, max: SAMPLE_LIMITS.placeMax };

/** Tên, kiểu bố cục và các loại sản phẩm dùng mẫu (kèm thứ tự khách thấy). */
export function SampleInfo({ composer }: { composer: ComposerState }) {
  const { doc, change, nameError } = composer;
  const layoutId = useId();
  const setPlace = (family: SampleFamily, at: number | undefined) =>
    change(({ placements }) => {
      const { [family]: _was, ...others } = placements;
      return { placements: at === undefined ? others : { ...others, [family]: at } };
    });
  return (
    <DetailPanel title={S.info}>
      <div className="space-y-4">
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <TextField
            label={S.name}
            required
            autoFocus
            maxLength={SAMPLE_LIMITS.nameMax}
            value={doc.name}
            error={nameError}
            onChange={(event) => change({ name: event.target.value })}
          />
          <FormField id={layoutId} label={S.layout} required hint={S.layoutHint[doc.layout]}>
            <FormSelect
              value={doc.layout}
              onValueChange={(value) => change({ layout: value as SampleLayout })}
            >
              <SelectTrigger {...fieldA11y(layoutId, undefined, true)} className={FORM_INPUT_CLASS}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SAMPLE_LAYOUTS.map((layout) => (
                  <SelectItem key={layout} value={layout}>
                    {SAMPLE_LAYOUT_LABELS[layout]}
                  </SelectItem>
                ))}
              </SelectContent>
            </FormSelect>
          </FormField>
        </div>
        <fieldset className="min-w-0">
          <legend className={FIELD_LABEL_CLASS}>{S.placements}</legend>
          <p className="text-ink-secondary mb-2 text-xs">{S.placementsHint}</p>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {SAMPLE_FAMILIES.map((family) => {
              const at = doc.placements[family];
              const label = SAMPLE_FAMILY_LABELS[family];
              return (
                <div key={family} className="space-y-2">
                  <label className="text-ink-primary flex w-fit cursor-pointer items-center gap-2 text-sm">
                    <Checkbox
                      checked={at !== undefined}
                      onCheckedChange={(checked) =>
                        setPlace(family, checked === true ? SAMPLE_LIMITS.newPlace : undefined)
                      }
                    />
                    {label}
                  </label>
                  {at !== undefined && (
                    <PartNumberField
                      label={S.place(label)}
                      value={at}
                      range={PLACE}
                      rangeText={S.placeRange}
                      integer
                      onChange={(value) => setPlace(family, value)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>
      </div>
    </DetailPanel>
  );
}
