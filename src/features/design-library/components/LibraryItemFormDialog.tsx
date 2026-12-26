"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { DESIGN_LIBRARY_LABELS as L } from "@/constants";

import { ApiError } from "@/lib/api/error";

import { LIBRARY_FIELD_CODES, libraryErrorMessage } from "@/features/design-library/errors";
import { useCreateLibraryItem, useUpdateLibraryItem } from "@/features/design-library/mutations";
import { libraryItemInputSchema } from "@/features/design-library/schemas";
import { suggestedName } from "@/features/design-library/selectors";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { TextField } from "@/components/shared/TextField";

import { LibraryFileField } from "./LibraryFileField";
import { LibraryGroupSelect } from "./LibraryGroupSelect";
import { LibraryReadingPreview } from "./LibraryReadingPreview";
import { useLibraryReading } from "./useLibraryReading";

import type { DesignLibraryDrawingKind } from "@/constants";
import type { LibraryGroup, LibraryItem, LibraryItemInput } from "@/features/design-library/types";

interface DialogProps {
  kind: DesignLibraryDrawingKind;
  /** `null` = thêm mẫu mới từ file SVG; có mẫu = sửa tên, nhóm, thứ tự. */
  item: LibraryItem | null;
  groups: readonly LibraryGroup[];
  onClose: () => void;
}

const valuesOf = (item: LibraryItem | null): LibraryItemInput => ({
  name: item?.name ?? "",
  groupId: item?.groupId ?? "",
  sortOrder: item ? String(item.sortOrder) : "",
});

function LibraryItemFormBody({ kind, item, groups, onClose }: DialogProps) {
  const reading = useLibraryReading(kind);
  const create = useCreateLibraryItem();
  const update = useUpdateLibraryItem();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<LibraryItemInput>({
    resolver: zodResolver(libraryItemInputSchema),
    defaultValues: valuesOf(null),
    // Người khác vừa sửa → danh sách tải lại, ô chưa gõ lấy giá trị mới, ô đang gõ giữ nguyên
    values: valuesOf(item),
    resetOptions: { keepDirtyValues: true },
  });
  const { errors, dirtyFields } = form.formState;
  const pending = create.isPending || update.isPending;

  const fail = (failure: unknown) => {
    const field = failure instanceof ApiError ? LIBRARY_FIELD_CODES[failure.code] : undefined;
    const message = libraryErrorMessage(failure);
    if (field) form.setError(field, { type: "server", message }, { shouldFocus: true });
    else setError(message);
  };
  const submit = form.handleSubmit((values) => {
    setError(null);
    const callbacks = { onSuccess: onClose, onError: fail };
    if (item) update.mutate({ id: item.id, version: item.version, values }, callbacks);
    else if (reading.file) create.mutate({ kind, file: reading.file, values }, callbacks);
  });
  const choose = (file: File | null) => {
    void reading.choose(file);
    if (file && !dirtyFields.name) form.setValue("name", suggestedName(file.name));
  };

  return (
    <FormDialogBody
      title={item ? L.editTitle(item.name) : L.createTitle[kind]}
      submitLabel={item ? L.save : L.create}
      canSubmit={item !== null || reading.drawing !== null}
      isPending={pending}
      error={error}
      onSubmit={() => void submit()}
      onCancel={onClose}
    >
      {!item && <LibraryFileField reading={reading} onChoose={choose} disabled={pending} />}
      {reading.drawing && <LibraryReadingPreview kind={kind} drawing={reading.drawing} />}
      <TextField label={L.name} required error={errors.name?.message} {...form.register("name")} />
      <div className="grid gap-3 sm:grid-cols-2">
        <LibraryGroupSelect
          control={form.control}
          groups={groups}
          error={errors.groupId?.message}
        />
        <TextField
          label={L.sortOrder}
          hint={L.sortOrderHint}
          inputMode="numeric"
          error={errors.sortOrder?.message}
          {...form.register("sortOrder")}
        />
      </div>
    </FormDialogBody>
  );
}

/** Thêm mẫu từ file SVG (đọc thử, xem trước) hoặc sửa tên / nhóm / thứ tự của một mẫu. */
export function LibraryItemFormDialog(props: DialogProps) {
  return (
    <FormDialog open onOpenChange={(next) => !next && props.onClose()}>
      <LibraryItemFormBody {...props} />
    </FormDialog>
  );
}
