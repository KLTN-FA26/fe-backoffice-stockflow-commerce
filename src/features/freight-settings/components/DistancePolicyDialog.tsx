"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";

import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";
import { PRICING_LIMITS } from "@/constants/pricing-settings";

import { pricingFormError } from "@/lib/validation/pricing-form-error";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { fieldA11y, FORM_INPUT_CLASS, FormField } from "@/components/shared/FormField";
import { useConfirmDiscard } from "@/components/shared/useConfirmDiscard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { policyFieldPaths } from "../distance-form-fields";
import { useSaveDistancePolicy } from "../distance-mutations";
import { policyForm } from "../distance-schemas";
import { PolicyBandFields } from "./PolicyBandFields";

import type { DistancePolicy, PolicyForm, PolicyInput } from "../distance-types";

interface DistancePolicyDialogProps {
  policy: DistancePolicy;
  close: () => void;
}

export function DistancePolicyDialog({ policy, close }: DistancePolicyDialogProps) {
  const form = useForm<PolicyForm, unknown, PolicyInput>({
    resolver: zodResolver(policyForm),
    mode: "onChange",
    defaultValues: {
      versionNo: policy.versionNo,
      note: "",
      minimumFee: String(policy.minimumFee),
      roundingStep: String(policy.roundingStep),
      bands: policy.bands.map((b) => ({
        code: b.code,
        toKm: b.toKm === null ? "" : String(b.toKm),
        dropFee: String(b.dropFee),
        pricePerM3: String(b.pricePerM3),
        pricePerExtraKm: b.pricePerExtraKm === null ? "" : String(b.pricePerExtraKm),
      })),
    },
  });
  const bands = useFieldArray({ control: form.control, name: "bands" });
  const mutation = useSaveDistancePolicy();
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  const { requestClose, discardDialog } = useConfirmDiscard(
    form.formState.isDirty,
    mutation.isPending,
    close,
  );
  const submit = form.handleSubmit((values) =>
    mutation.mutate(values, {
      onSuccess: close,
      onError: (e) =>
        setError(
          pricingFormError<PolicyForm>(
            form.setError,
            policyFieldPaths(form.getValues("bands").length),
            e,
          ),
        ),
    }),
  );
  const input = (name: "minimumFee" | "roundingStep" | "note", label: string) => (
    <FormField
      id={`policy-${name}`}
      label={label}
      required
      error={form.formState.errors[name]?.message}
      key={name}
    >
      <Input
        className={FORM_INPUT_CLASS}
        {...fieldA11y(`policy-${name}`, form.formState.errors[name]?.message)}
        {...form.register(name)}
      />
    </FormField>
  );
  return (
    <>
      <FormDialog open className="sm:max-w-5xl" onOpenChange={(open) => !open && requestClose()}>
        <FormDialogBody
          title={L.policy}
          description={L.policyDescription}
          submitLabel={L.save}
          canSubmit={form.formState.isValid}
          isPending={mutation.isPending}
          error={error}
          onSubmit={() => void submit()}
          onCancel={requestClose}
        >
          {bands.fields.map((b, index) => (
            <div key={b.id} className="space-y-(--space-sm)">
              <PolicyBandFields form={form} index={index} />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={bands.fields.length === 1}
                onClick={() => {
                  const band = form.getValues(`bands.${index}`);
                  if (Object.values(band).some((value) => value !== "")) setRemoving(index);
                  else bands.remove(index);
                }}
              >
                {L.removeBand}
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={bands.fields.length >= PRICING_LIMITS.bands}
            onClick={() =>
              bands.append({ code: "", toKm: "", dropFee: "", pricePerM3: "", pricePerExtraKm: "" })
            }
          >
            {L.addBand}
          </Button>
          {input("minimumFee", L.minimumFee)}
          {input("roundingStep", L.roundingStep)}
          {input("note", L.note)}
        </FormDialogBody>
      </FormDialog>
      {discardDialog}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={L.removeBand}
        description={L.removeBandDescription}
        confirmLabel={L.removeBand}
        onConfirm={() => {
          if (removing !== null) bands.remove(removing);
          setRemoving(null);
        }}
      />
    </>
  );
}
