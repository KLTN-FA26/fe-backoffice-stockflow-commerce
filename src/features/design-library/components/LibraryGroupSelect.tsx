"use client";

import { useId } from "react";
import { Controller } from "react-hook-form";

import { DESIGN_LIBRARY_LABELS as L } from "@/constants";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { fieldA11y, FormField } from "@/components/shared/FormField";

import type { Control } from "react-hook-form";
import type { LibraryGroup, LibraryItemInput } from "@/features/design-library/types";

/** Ô chọn nhóm của mẫu — chỉ các nhóm cùng loại (nền hoặc hình). */
export function LibraryGroupSelect({
  control,
  groups,
  error,
}: {
  control: Control<LibraryItemInput>;
  groups: readonly LibraryGroup[];
  error?: string;
}) {
  const id = useId();
  return (
    <FormField id={id} label={L.group} required error={error}>
      <Controller
        control={control}
        name="groupId"
        render={({ field }) => (
          <Select value={field.value} onValueChange={field.onChange}>
            <SelectTrigger {...fieldA11y(id, error)} className={FORM_SELECT_CLASS}>
              <SelectValue placeholder={L.groupPlaceholder} />
            </SelectTrigger>
            <SelectContent>
              {groups.map((group) => (
                <SelectItem key={group.id} value={group.id}>
                  {group.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
    </FormField>
  );
}
