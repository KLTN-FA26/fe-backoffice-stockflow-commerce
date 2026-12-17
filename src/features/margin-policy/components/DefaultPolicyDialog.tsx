"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { MARGIN_POLICY_LABELS as L } from "@/constants/labels-margin-policy";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { useConfirmDiscard } from "@/components/shared/useConfirmDiscard";

import { marginFormError } from "../errors";
import { defaultForm } from "../form-schemas";
import { useSaveMarginDefaults } from "../mutations";
import { defaultFormValues, defaultsMoveBands, defaultUpdateOf } from "../selectors";
import { DefaultPolicyFields } from "./DefaultPolicyFields";
import { ImpactPreview } from "./ImpactPreview";
import { PolicyField } from "./PolicyField";
import { useImpactGate } from "./useImpactGate";

import type { DefaultForm, DefaultFormOutput, ImpactInput, MarginDefaults } from "../types";

const FIELDS = [
  "minMarkupPercent",
  "targetMarkupPercent",
  "suggestedPriceStep",
  "costValidityDays",
  "costExpiryNoticeDays",
  "costDigestTime",
  "costRequestDueHours",
  "priceReviewDueHours",
  "note",
] as const;

interface DefaultPolicyDialogProps {
  defaults: MarginDefaults;
  close: () => void;
}

/** Layer (a) edit: a change of the pair or the price step is previewed on the drafts before it can be saved. */
export function DefaultPolicyDialog({ defaults, close }: DefaultPolicyDialogProps) {
  const form = useForm<DefaultForm, unknown, DefaultFormOutput>({
    resolver: zodResolver(defaultForm),
    mode: "onChange",
    defaultValues: defaultFormValues(defaults),
  });
  const save = useSaveMarginDefaults();
  const gate = useImpactGate();
  const [error, setError] = useState<string | null>(null);
  const { requestClose, discardDialog } = useConfirmDiscard(
    form.formState.isDirty,
    save.isPending,
    close,
  );
  const parsed = defaultForm.safeParse(useWatch({ control: form.control }));
  const impactInput: ImpactInput | null =
    parsed.success && defaultsMoveBands(parsed.data, defaults)
      ? {
          layer: "DEFAULT",
          minMarkupPercent: parsed.data.minMarkupPercent,
          targetMarkupPercent: parsed.data.targetMarkupPercent,
          suggestedPriceStep: parsed.data.suggestedPriceStep,
        }
      : null;
  const impact = gate.impactOf(impactInput);
  const ready = impactInput === null || impact !== null;
  const onError = (e: unknown) => setError(marginFormError(form.setError, FIELDS, e));
  const submit = form.handleSubmit((values) => {
    setError(null);
    if (!ready && impactInput) return gate.run(impactInput, onError);
    save.mutate(defaultUpdateOf(values, defaults.version), { onSuccess: close, onError });
  });
  return (
    <>
      <FormDialog
        open
        onOpenChange={(open) => !open && requestClose()}
        className={impact ? "sm:max-w-5xl" : "sm:max-w-[640px]"}
      >
        <FormDialogBody
          title={L.defaults}
          submitLabel={ready ? L.save : L.preview}
          canSubmit={form.formState.isValid && form.formState.isDirty}
          isPending={save.isPending || gate.isPending}
          error={error}
          onSubmit={() => void submit()}
          onCancel={requestClose}
        >
          <DefaultPolicyFields form={form} />
          <PolicyField
            id="margin-default-note"
            label={L.note}
            registration={form.register("note")}
            error={form.formState.errors.note?.message}
          />
          {impact && <ImpactPreview impact={impact} />}
        </FormDialogBody>
      </FormDialog>
      {discardDialog}
    </>
  );
}
