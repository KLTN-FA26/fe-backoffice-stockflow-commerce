"use client";

import { useState } from "react";

import { PRINT_MATRIX_LABELS as M, SEAM_MODE_LABELS, SEAM_MODES } from "@/constants";

import { cellGeometry, cellIssues } from "@/features/print-method/matrix";

import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FORM_INPUT_CLASS, FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { TextField } from "@/components/shared/TextField";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";

import type { CellDraft, CellDraftField } from "@/features/print-method/matrix";

const NUM = `${FORM_INPUT_CLASS} tabular-nums`;
const SEAM_ID = "print-cell-seam";

interface CellDialogProps {
  title: string;
  shape: string;
  layout: string;
  methodMax: number | null;
  initial: CellDraft;
  /** Lỗi BE trả cho ô này (`cells[i].<trường>`). */
  serverError?: string;
  onApply: (draft: CellDraft) => void;
  onCancel: () => void;
}

function CellForm({
  title,
  shape,
  layout,
  methodMax,
  initial,
  serverError,
  onApply,
  onCancel,
}: CellDialogProps) {
  const [draft, setDraft] = useState(initial);
  const [touched, setTouched] = useState(false);
  const issues = cellIssues(draft, shape, layout, methodMax);
  const { framed, seamed, frameHeight } = cellGeometry(shape, layout);
  const field = (name: CellDraftField, label: string, hint?: string) => (
    <TextField
      label={label}
      className={NUM}
      inputMode="decimal"
      hint={hint}
      value={draft[name]}
      error={touched ? issues[name] : undefined}
      onChange={(event) => setDraft((current) => ({ ...current, [name]: event.target.value }))}
    />
  );

  return (
    <FormDialogBody
      title={title}
      submitLabel={M.apply}
      canSubmit
      isPending={false}
      error={serverError ?? null}
      onSubmit={() => {
        setTouched(true);
        if (Object.keys(issues).length === 0) onApply(draft);
      }}
      onCancel={onCancel}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {field(
          "maxColours",
          M.maxColours,
          methodMax != null ? M.maxColoursHint(methodMax) : undefined,
        )}
        {framed && field("frameWidthMm", M.frameWidthMm)}
        {frameHeight && field("frameHeightMm", M.frameHeightMm, M.frameHeightHint)}
        {seamed && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={SEAM_ID} className={FIELD_LABEL_CLASS}>
              {M.seamMode}
            </Label>
            <Select
              value={draft.seamMode}
              onValueChange={(seamMode) => setDraft((current) => ({ ...current, seamMode }))}
            >
              <SelectTrigger
                id={SEAM_ID}
                className={FORM_SELECT_CLASS}
                aria-invalid={touched && issues.seamMode ? true : undefined}
              >
                <SelectValue placeholder={M.seamMode} />
              </SelectTrigger>
              <SelectContent>
                {SEAM_MODES.map((mode) => (
                  <SelectItem key={mode} value={mode}>
                    {SEAM_MODE_LABELS[mode]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {touched && issues.seamMode && (
              <p role="alert" className="text-danger text-xs">
                {issues.seamMode}
              </p>
            )}
          </div>
        )}
        {seamed && field("seamGapMm", M.seamGapMm)}
        {field("safeTopMm", M.safeTopMm)}
        {field("safeBottomMm", M.safeBottomMm)}
        {field("safeSideMm", M.safeSideMm)}
        {field("bleedMm", M.bleedMm)}
      </div>
    </FormDialogBody>
  );
}

/**
 * Sửa số đo một ô ma trận — chỉ hiện ô hợp với hình dạng + kiểu vùng in (khung cho ly một / hai mặt, khe nối cho ly quấn
 * quanh thân; túi không có cả hai). Áp dụng chỉ ghi vào bản nháp; lưu cùng cách in.
 */
export function CellDialog({ open, ...props }: CellDialogProps & { open: boolean }) {
  return (
    <FormDialog open={open} onOpenChange={(next) => !next && props.onCancel()}>
      {open && <CellForm {...props} />}
    </FormDialog>
  );
}
