"use client";

import { Controller } from "react-hook-form";
import { cn } from "cn";

import { UI_LABELS } from "@/constants";

import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";

import { FormField } from "../shared/form-parts";

import type { UseFormReturn } from "react-hook-form";
import type {
  LayoutShelf,
  LocationLabelBody,
  LocationLabelInput,
} from "@/features/warehouse-map/types";

const P = UI_LABELS.warehouseMap.print;
/** Tiêu đề nhóm trong cột tuỳ chọn của dialog in nhãn. */
export const LABEL_LEGEND_CLASS = "text-ink-primary mb-2 text-[0.8125rem] font-medium";
/** Tầng là viên bấm bật / tắt (ô tick thật nằm trong, ẩn khỏi mắt). */
const LEVEL_CHIP_CLASS =
  "has-focus-visible:ring-brand/30 inline-flex h-8 min-w-14 cursor-pointer items-center justify-center rounded-full border px-3 text-[0.8125rem] font-medium tabular-nums transition-colors has-focus-visible:ring-2";

/** In nhãn một kệ (docs 06 §4.3 bước 1): chọn kệ, tuỳ chọn một số tầng — không chọn tầng nào = mọi tầng. */
export function ShelfLabelFields({
  form,
  shelves,
  shelfId,
}: {
  form: UseFormReturn<LocationLabelInput, unknown, LocationLabelBody>;
  /** Kệ còn trên bố cục, đã sắp theo mã. */
  shelves: readonly LayoutShelf[];
  shelfId: string;
}) {
  const errors = form.formState.errors;
  const shelf = shelves.find((item) => item.id === shelfId);
  return (
    <>
      <Controller
        control={form.control}
        name="shelfId"
        render={({ field }) => (
          <FormField id="label-shelf" label={P.shelf} required error={errors.shelfId?.message}>
            <Select
              value={field.value}
              onValueChange={(next) => {
                field.onChange(next);
                form.setValue("levelIndexes", [], { shouldValidate: true });
              }}
            >
              <SelectTrigger id="label-shelf" className={FORM_SELECT_CLASS}>
                <SelectValue placeholder={P.shelfPlaceholder} />
              </SelectTrigger>
              <TitledSelectContent title={P.shelf}>
                {shelves.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.code} — {item.name}
                  </SelectItem>
                ))}
              </TitledSelectContent>
            </Select>
          </FormField>
        )}
      />
      {shelf && shelf.levels.length > 0 && (
        <Controller
          control={form.control}
          name="levelIndexes"
          render={({ field }) => (
            <fieldset className="m-0 min-w-0 border-0 p-0">
              <legend className={LABEL_LEGEND_CLASS}>{P.levels}</legend>
              <div className="flex flex-wrap gap-1.5">
                {[...shelf.levels]
                  .sort((a, b) => a.levelIndex - b.levelIndex)
                  .map(({ levelIndex }) => (
                    <label
                      key={levelIndex}
                      className={cn(
                        LEVEL_CHIP_CLASS,
                        field.value.includes(levelIndex)
                          ? "border-ink-primary bg-ink-primary text-ink-inverse"
                          : "border-border-default bg-bg-surface text-ink-secondary hover:border-border-strong",
                      )}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={field.value.includes(levelIndex)}
                        onChange={(event) =>
                          field.onChange(
                            event.target.checked
                              ? [...field.value, levelIndex]
                              : field.value.filter((index) => index !== levelIndex),
                          )
                        }
                      />
                      {P.level(levelIndex)}
                    </label>
                  ))}
              </div>
              <p className="text-ink-tertiary mt-2 text-xs">{P.levelsHint}</p>
            </fieldset>
          )}
        />
      )}
    </>
  );
}
