"use client";

import { useId } from "react";

import { DESIGN_LIBRARY_LABELS as L } from "@/constants";

import { Alert } from "@/components/shared/Alert";
import { FilePickerField } from "@/components/shared/FilePickerField";
import { fieldA11y, FormField } from "@/components/shared/FormField";

import type { LibraryReadingState } from "./useLibraryReading";

/** Ô chọn file SVG; dưới ô là yêu cầu của file, rồi mọi lý do file chưa dùng được. */
export function LibraryFileField({
  reading,
  onChoose,
  disabled,
}: {
  reading: LibraryReadingState;
  onChoose: (file: File | null) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="space-y-2">
      <FormField id={id} label={L.file} required hint={L.fileHint}>
        <FilePickerField
          {...fieldA11y(id, undefined, true)}
          accept=".svg,image/svg+xml"
          fileName={reading.file?.name}
          onChange={onChoose}
          disabled={disabled}
          aria-invalid={reading.problems.length > 0}
        />
      </FormField>
      {reading.pending && (
        <p role="status" className="text-ink-secondary text-[0.8125rem]">
          {L.reading}
        </p>
      )}
      {reading.problems.length > 0 && (
        <Alert tone="danger">
          <p className="font-medium">{L.problemsTitle}</p>
          <ul className="list-disc pl-5">
            {reading.problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </Alert>
      )}
    </div>
  );
}
