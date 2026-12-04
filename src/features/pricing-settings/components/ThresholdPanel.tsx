"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";

import { formatDateTime } from "@/lib/format/date";
import { formatRatePercent } from "@/lib/format/number";
import { pricingFormError } from "@/lib/validation/pricing-form-error";

import { SettingsQueryState } from "@/components/backoffice/SettingsQueryState";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { fieldA11y, FORM_INPUT_CLASS, FormField } from "@/components/shared/FormField";
import { useConfirmDiscard } from "@/components/shared/useConfirmDiscard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { useSaveThreshold } from "../mutations";
import { useThreshold } from "../queries";
import { thresholdForm } from "../schemas";

import type { Threshold, ThresholdForm, ThresholdOutput } from "../types";

interface ThresholdPanelProps {
  canEdit: boolean;
}

export function ThresholdPanel({ canEdit }: ThresholdPanelProps) {
  const query = useThreshold(true);
  const [editing, setEditing] = useState<Threshold | null>(null);
  return (
    <DetailPanel
      title={L.threshold}
      description={canEdit ? L.description : L.noEdit}
      actions={
        canEdit &&
        query.data && (
          <Button variant="outline" size="sm" onClick={() => query.data && setEditing(query.data)}>
            {L.edit}
          </Button>
        )
      }
    >
      <SettingsQueryState
        pending={query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
      />
      {query.data && (
        <FactGrid columns={3}>
          <Fact label={L.percent}>{formatRatePercent(query.data.thresholdPercent)}</Fact>
          <Fact label={L.who}>{query.data.updatedByName ?? L.unknown}</Fact>
          <Fact label={L.when}>
            {query.data.updatedAt ? formatDateTime(query.data.updatedAt) : L.unknown}
          </Fact>
        </FactGrid>
      )}
      {canEdit && editing && query.data && (
        <ThresholdDialog setting={editing} close={() => setEditing(null)} />
      )}
    </DetailPanel>
  );
}

interface ThresholdDialogProps {
  setting: Threshold;
  close: () => void;
}

function ThresholdDialog({ setting, close }: ThresholdDialogProps) {
  const form = useForm<ThresholdForm, unknown, ThresholdOutput>({
    resolver: zodResolver(thresholdForm),
    mode: "onChange",
    defaultValues: { thresholdPercent: String(setting.thresholdPercent), note: "" },
  });
  const mutation = useSaveThreshold();
  const [error, setError] = useState<string | null>(null);
  const { requestClose, discardDialog } = useConfirmDiscard(
    form.formState.isDirty,
    mutation.isPending,
    close,
  );
  const submit = form.handleSubmit((values) =>
    mutation.mutate(
      { ...values, version: setting.version },
      {
        onSuccess: close,
        onError: (e) =>
          setError(pricingFormError<ThresholdForm>(form.setError, ["thresholdPercent", "note"], e)),
      },
    ),
  );
  return (
    <>
      <FormDialog open onOpenChange={(open) => !open && requestClose()}>
        <FormDialogBody
          title={L.threshold}
          description={L.description}
          submitLabel={L.save}
          canSubmit={form.formState.isValid}
          isPending={mutation.isPending}
          error={error}
          onSubmit={() => void submit()}
          onCancel={requestClose}
        >
          <FormField
            id="threshold-percent"
            label={L.percent}
            required
            error={form.formState.errors.thresholdPercent?.message}
          >
            <Input
              className={FORM_INPUT_CLASS}
              {...fieldA11y("threshold-percent", form.formState.errors.thresholdPercent?.message)}
              {...form.register("thresholdPercent")}
            />
          </FormField>
          <FormField
            id="threshold-note"
            label={L.note}
            required
            error={form.formState.errors.note?.message}
          >
            <Input
              className={FORM_INPUT_CLASS}
              {...fieldA11y("threshold-note", form.formState.errors.note?.message)}
              {...form.register("note")}
            />
          </FormField>
        </FormDialogBody>
      </FormDialog>
      {discardDialog}
    </>
  );
}
