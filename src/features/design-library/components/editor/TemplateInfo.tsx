"use client";

import { DESIGN_LIBRARY_LABELS as L } from "@/constants";

import { TextField } from "@/components/shared/TextField";

import { LibraryGroupSelect } from "../LibraryGroupSelect";

import type { UseFormReturn } from "react-hook-form";
import type { LibraryGroup, LibraryItemInput } from "@/features/design-library/types";

/** Tên, nhóm và thứ tự của mẫu chữ, trên khung soạn. */
export function TemplateInfo({
  form,
  groups,
}: {
  form: UseFormReturn<LibraryItemInput>;
  groups: readonly LibraryGroup[];
}) {
  const { errors } = form.formState;
  return (
    <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,1fr)]">
      <TextField label={L.name} required error={errors.name?.message} {...form.register("name")} />
      <LibraryGroupSelect control={form.control} groups={groups} error={errors.groupId?.message} />
      <TextField
        label={L.sortOrder}
        inputMode="numeric"
        error={errors.sortOrder?.message}
        {...form.register("sortOrder")}
      />
    </div>
  );
}
