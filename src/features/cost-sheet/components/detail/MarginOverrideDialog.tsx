"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import { COST_SHEET_LIMITS, MARGIN_OVERRIDE_LABELS as M } from "@/constants/labels-cost-sheet";
import { ApiError } from "@/lib/api/error";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { costErrorMessage } from "../../errors";
import { overrideFormSchema, toOverrideBody } from "../../input-schemas";
import { usePutMarginOverride } from "../../mutations";
import { overrideFormDefaults, percentText } from "../../selectors";
import { NOTE } from "../shared";
import { OverrideFields, SupersededLink } from "./OverrideFields";

import type { OverrideBody, OverrideFormValues } from "../../input-schemas";
import type { CostSheet, MarginOverride } from "../../types";

const REASON_CODE = "MARGIN_OVERRIDE_REASON_REQUIRED";

/**
 * "Đặt khung riêng" (`PUT …/margin-override`, `sales-margin-policies:UPDATE`): the sheet's own markup pair, with a
 * reason (MARGIN_OVERRIDE_REASON_REQUIRED lands on it). The band's version goes with every change
 * after the first. "Giữ như bảng trước" sends the replaced sheet's band id instead of pairs (`keptFromOverrideId`).
 */
export function MarginOverrideDialog({
  sheet,
  previousBand,
  onClose,
}: {
  sheet: CostSheet;
  /** The band of the sheet this one replaced, if it had one. */
  previousBand: MarginOverride | null;
  onClose: () => void;
}) {
  const form = useForm<OverrideFormValues>({
    resolver: zodResolver(overrideFormSchema),
    mode: "onChange",
    defaultValues: overrideFormDefaults(sheet),
  });
  const [keep, setKeep] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const put = usePutMarginOverride();
  const version = sheet.override?.version;
  const reason = useWatch({ control: form.control, name: "reason" }).trim();
  const reasonOk = reason !== "" && reason.length <= COST_SHEET_LIMITS.textMax;

  const send = (body: OverrideBody) => {
    setError(null);
    put.mutate(
      { id: sheet.id, body },
      {
        onSuccess: onClose,
        onError: (e) => {
          if (e instanceof ApiError && e.code === REASON_CODE)
            form.setError("reason", { type: "server", message: costErrorMessage(e) });
          else setError(costErrorMessage(e));
        },
      },
    );
  };
  const save = () => {
    if (put.isPending) return;
    if (keep && previousBand) {
      if (!reasonOk) return void form.trigger("reason");
      send({
        ...(version === undefined ? {} : { version }),
        reason,
        keptFromOverrideId: previousBand.id,
      });
    } else void form.handleSubmit((values) => send(toOverrideBody(values, version)))();
  };

  return (
    <FormDialog open onOpenChange={(open) => !open && !put.isPending && onClose()}>
      <FormDialogBody
        title={sheet.override ? M.editTitle : M.title}
        description={M.description}
        submitLabel={M.save}
        canSubmit={keep ? reasonOk : form.formState.isValid}
        isPending={put.isPending}
        error={error}
        onSubmit={save}
        onCancel={onClose}
      >
        <SupersededLink error={put.error} sheetId={sheet.id} onNavigate={onClose} />
        {previousBand && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant={keep ? "default" : "outline"}
              size="sm"
              aria-pressed={keep}
              onClick={() => setKeep((k) => !k)}
            >
              {M.keepPrevious}
            </Button>
            <span className={NOTE}>
              {M.keepPreviousHint(
                percentText(previousBand.minMarkupPercent),
                percentText(previousBand.targetMarkupPercent),
              )}
            </span>
          </div>
        )}
        {!keep && <OverrideFields form={form} />}
        <div className="space-y-1">
          <Label htmlFor="ovr-reason" className={FIELD_LABEL_CLASS}>
            {M.reason}
          </Label>
          <Textarea
            id="ovr-reason"
            rows={2}
            maxLength={COST_SHEET_LIMITS.textMax + 1}
            className={FORM_TEXTAREA_CLASS}
            {...form.register("reason")}
          />
          {form.formState.errors.reason && (
            <p className="text-danger text-xs">{form.formState.errors.reason.message}</p>
          )}
        </div>
      </FormDialogBody>
    </FormDialog>
  );
}
