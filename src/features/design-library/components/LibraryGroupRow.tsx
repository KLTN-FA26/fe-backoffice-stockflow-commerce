"use client";

import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { DESIGN_LIBRARY_LABELS as L } from "@/constants";

import { libraryErrorMessage } from "@/features/design-library/errors";
import { useCreateLibraryGroup, useUpdateLibraryGroup } from "@/features/design-library/mutations";
import { libraryGroupInputSchema } from "@/features/design-library/schemas";

import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import type { DesignLibraryKind } from "@/constants";
import type { LibraryGroup, LibraryGroupInput } from "@/features/design-library/types";

/** Lưu xong: giá trị vừa lưu thành mốc mới (mặc định của form giữ lại chữ đang gõ khi danh sách tải lại). */
const CLEAN = { keepDirtyValues: false } as const;
const EMPTY: LibraryGroupInput = { name: "", sortOrder: "" };

/** Một nhóm trong hộp "Nhóm mẫu", lưu riêng từng dòng. `group` null = dòng thêm nhóm mới. */
export function LibraryGroupRow({
  kind,
  group,
  disabled = false,
}: {
  kind: DesignLibraryKind;
  group: LibraryGroup | null;
  disabled?: boolean;
}) {
  const errorId = useId();
  const create = useCreateLibraryGroup();
  const update = useUpdateLibraryGroup();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<LibraryGroupInput>({
    resolver: zodResolver(libraryGroupInputSchema),
    defaultValues: EMPTY,
    values: group ? { name: group.name, sortOrder: String(group.sortOrder) } : EMPTY,
    resetOptions: { keepDirtyValues: true },
  });
  const { errors, isDirty } = form.formState;
  const pending = create.isPending || update.isPending;
  const error = errors.name?.message ?? errors.sortOrder?.message ?? serverError;
  const onError = (failure: unknown) => setServerError(libraryErrorMessage(failure));

  const submit = form.handleSubmit((values) => {
    if (pending || !isDirty) return;
    setServerError(null);
    if (group)
      update.mutate(
        { id: group.id, version: group.version, values },
        { onSuccess: () => form.reset(values, CLEAN), onError },
      );
    else create.mutate({ kind, values }, { onSuccess: () => form.reset(EMPTY, CLEAN), onError });
  });

  const field = { disabled, "aria-describedby": error ? errorId : undefined };
  return (
    <form onSubmit={(event) => void submit(event)} className="py-2">
      <div className="flex items-center gap-2">
        <Input
          {...form.register("name")}
          {...field}
          aria-label={group ? L.groupNameAria(group.name) : L.groupNewName}
          aria-invalid={Boolean(errors.name)}
          placeholder={group ? undefined : L.groupNewName}
          className={`${FORM_INPUT_CLASS} min-w-0 flex-1`}
        />
        <Input
          {...form.register("sortOrder")}
          {...field}
          aria-label={group ? L.groupOrderAria(group.name) : L.groupNewOrder}
          aria-invalid={Boolean(errors.sortOrder)}
          placeholder={L.groupOrder}
          inputMode="numeric"
          className={`${FORM_INPUT_CLASS} w-20 text-right tabular-nums`}
        />
        <span className="text-ink-secondary w-16 shrink-0 text-right text-[0.8125rem] tabular-nums">
          {group && L.groupItems(group.itemCount)}
        </span>
        <Button
          type="submit"
          variant="outline"
          size="sm"
          className="w-24 shrink-0"
          disabled={disabled || pending || !isDirty}
          aria-label={group ? L.groupSaveAria(group.name) : undefined}
        >
          {group ? L.groupSave : L.groupAdd}
        </Button>
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-danger mt-1 text-xs">
          {error}
        </p>
      )}
    </form>
  );
}
