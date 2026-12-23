"use client";

import { useState } from "react";

import { DESIGN_LIBRARY_LABELS as L } from "@/constants";

import { libraryErrorMessage } from "@/features/design-library/errors";
import { useReplaceLibraryDrawing } from "@/features/design-library/mutations";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { LibraryFileField } from "./LibraryFileField";
import { LibraryReadingPreview } from "./LibraryReadingPreview";
import { useLibraryReading } from "./useLibraryReading";

import type { ReactNode } from "react";
import type { LibraryItem } from "@/features/design-library/types";

function Side({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="min-w-0 space-y-1.5">
      <h3 className="text-ink-secondary text-[0.8125rem] font-medium">{title}</h3>
      {children}
    </section>
  );
}

function LibraryReplaceBody({ item, onClose }: { item: LibraryItem; onClose: () => void }) {
  const reading = useLibraryReading(item.kind);
  const replace = useReplaceLibraryDrawing();
  const [error, setError] = useState<string | null>(null);
  const { file, drawing } = reading;
  const submit = () => {
    if (!file) return;
    setError(null);
    replace.mutate(
      { id: item.id, version: item.version, file },
      { onSuccess: onClose, onError: (failure) => setError(libraryErrorMessage(failure)) },
    );
  };
  return (
    <FormDialogBody
      title={L.replaceTitle(item.name)}
      description={L.replaceNote}
      submitLabel={L.replaceSubmit}
      canSubmit={drawing !== null}
      isPending={replace.isPending}
      error={error}
      onSubmit={submit}
      onCancel={onClose}
    >
      <LibraryFileField
        reading={reading}
        onChoose={(next) => void reading.choose(next)}
        disabled={replace.isPending}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Side title={L.drawingNow}>
          <LibraryReadingPreview kind={item.kind} drawing={item} label={L.drawingNow} />
        </Side>
        <Side title={L.drawingNext}>
          {drawing ? (
            <LibraryReadingPreview kind={item.kind} drawing={drawing} label={L.drawingNext} />
          ) : (
            <p className="border-border-default text-ink-secondary flex h-56 items-center justify-center rounded-(--field-radius) border border-dashed text-[0.8125rem]">
              {L.drawingNextEmpty}
            </p>
          )}
        </Side>
      </div>
    </FormDialogBody>
  );
}

/** Thay file SVG của một mẫu: hình đang dùng và hình mới đặt cạnh nhau trước khi thay. */
export function LibraryReplaceDialog(props: { item: LibraryItem; onClose: () => void }) {
  return (
    <FormDialog open onOpenChange={(next) => !next && props.onClose()} className="sm:max-w-[640px]">
      <LibraryReplaceBody {...props} />
    </FormDialog>
  );
}
