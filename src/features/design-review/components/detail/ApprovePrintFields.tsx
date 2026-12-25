"use client";

import { useState } from "react";

import { DESIGN_APPROVE_LIMITS as LIMITS, DESIGN_PRINT_INFO_LABELS as P } from "@/constants";

import {
  approvePrintIssues,
  confirmState,
  toApproveConfirm,
} from "@/features/design-review/schemas-approve";

import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { FORM_INPUT_CLASS, FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Notice } from "@/components/shared/Notice";
import { TextField } from "@/components/shared/TextField";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import type { ApprovePrintFields } from "@/features/design-review/schemas-approve";
import type { DesignPrint } from "@/features/design-review/types";

const EMPTY: ApprovePrintFields = { colourCount: "", plateCount: "", overLimitReason: "" };
const REASON_ID = "approve-over-limit-reason";

/**
 * Ô xác nhận số màu, số bản, lý do vượt trong hộp Duyệt (FE-02 §B8). Luật ở `schemas-approve.ts`; lỗi BE trả theo trường
 * (`colourCount`, `plateCount`, `overLimitReason`) hiện đúng ô. Đóng hộp → về trống (`open` đổi).
 */
export function useApprovePrint(
  print: DesignPrint | null | undefined,
  open: boolean,
  serverErrors: Readonly<Record<string, string>> | undefined,
  disabled: boolean,
) {
  const [fields, setFields] = useState(EMPTY);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) setFields(EMPTY);
  }
  const issues = approvePrintIssues(print, fields);
  const errorOf = (key: keyof ApprovePrintFields) => issues[key] ?? serverErrors?.[key];
  const set = (key: keyof ApprovePrintFields) => (value: string) =>
    setFields((current) => ({ ...current, [key]: value }));
  const state = confirmState(print, fields);
  const showReason = state.over && state.policy === "REVIEW";
  const blocked = state.over && state.policy !== "REVIEW";

  const node =
    state.counted == null ? null : (
      <div className="space-y-3">
        {blocked && state.colours != null && state.max != null && (
          <Notice tone="danger">{P.blocked(state.colours, state.max)}</Notice>
        )}
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label={P.colourCount}
            inputMode="numeric"
            className={`${FORM_INPUT_CLASS} tabular-nums`}
            placeholder={String(state.suggested ?? state.counted)}
            value={fields.colourCount}
            disabled={disabled}
            hint={P.colourCountHint(state.counted, state.suggested)}
            error={blocked ? undefined : errorOf("colourCount")}
            onChange={(event) => set("colourCount")(event.target.value)}
          />
          <TextField
            label={P.plateCount}
            inputMode="numeric"
            className={`${FORM_INPUT_CLASS} tabular-nums`}
            value={fields.plateCount}
            disabled={disabled}
            hint={P.plateCountHint}
            error={errorOf("plateCount")}
            onChange={(event) => set("plateCount")(event.target.value)}
          />
        </div>
        {showReason && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={REASON_ID} className={FIELD_LABEL_CLASS}>
              {P.reason}
            </Label>
            <Textarea
              id={REASON_ID}
              value={fields.overLimitReason}
              maxLength={LIMITS.reasonMax}
              rows={2}
              disabled={disabled}
              aria-invalid={errorOf("overLimitReason") ? true : undefined}
              onChange={(event) => set("overLimitReason")(event.target.value)}
              className={`${FORM_TEXTAREA_CLASS} min-h-16 resize-none`}
            />
            {errorOf("overLimitReason") && (
              <p role="alert" className="text-danger text-xs">
                {errorOf("overLimitReason")}
              </p>
            )}
          </div>
        )}
      </div>
    );

  return {
    node,
    /** The plates as typed; null while the field is empty (the BE works them out) or wrong. */
    plateCount: issues.plateCount ? null : (toApproveConfirm(print, fields).plateCount ?? null),
    invalid: Object.keys(issues).length > 0,
    confirm: () => toApproveConfirm(print, fields),
  };
}
