"use client";

import { useState } from "react";

import {
  DESIGN_LIBRARY_LABELS as L,
  DESIGN_LIBRARY_SAMPLE,
  LIBRARY_SAMPLE_LABELS as S,
} from "@/constants";

import { libraryErrorMessage } from "@/features/design-library/errors";
import { useDeleteLibraryItem } from "@/features/design-library/mutations";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { toast } from "@/components/shared/Toast";

import type { LibraryEntry } from "@/features/design-library/types";

/** Hỏi lại trước khi xoá hẳn một mẫu; lỗi hiện ngay trong hộp. */
export function LibraryDeleteDialog({
  item,
  onDeleted,
  onClose,
}: {
  item: LibraryEntry;
  onDeleted: () => void;
  onClose: () => void;
}) {
  const remove = useDeleteLibraryItem();
  const [error, setError] = useState<string | null>(null);
  return (
    <ConfirmDialog
      open
      onOpenChange={(next) => !next && !remove.isPending && onClose()}
      title={L.deleteTitle(item.name)}
      description={item.kind === DESIGN_LIBRARY_SAMPLE ? S.deleteDescription : L.deleteDescription}
      confirmLabel={L.remove}
      loading={remove.isPending}
      closeOnConfirm={false}
      error={error}
      onConfirm={() =>
        remove.mutate(
          { kind: item.kind, id: item.id, version: item.version },
          {
            onSuccess: () => {
              toast.success(L.deleted(item.name));
              onDeleted();
              onClose();
            },
            onError: (failure) => setError(libraryErrorMessage(failure)),
          },
        )
      }
    />
  );
}
