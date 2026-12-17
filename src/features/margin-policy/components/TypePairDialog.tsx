"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { MARGIN_POLICY_LABELS as L } from "@/constants/labels-margin-policy";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { useConfirmDiscard } from "@/components/shared/useConfirmDiscard";

import { marginFormError } from "../errors";
import { typePairForm } from "../form-schemas";
import { useSaveTypePair } from "../mutations";
import { ImpactPreview } from "./ImpactPreview";
import { PolicyField } from "./PolicyField";
import { useImpactGate } from "./useImpactGate";

import type {
  ImpactInput,
  MarginDefaults,
  ProductTypePolicy,
  TypePairForm,
  TypePairFormOutput,
} from "../types";

const FIELDS = ["minMarkupPercent", "targetMarkupPercent", "note"] as const;

interface TypePairDialogProps {
  type: ProductTypePolicy;
  /** The company's pair prefills a type's first pair. */
  defaults: MarginDefaults;
  close: () => void;
}

/**
 * Layer (b): a print product type's own pair, new (no version) or changed. Every pair is previewed on the drafts
 * first; the same pair again saves nothing on the BE, so it is not offered.
 */
export function TypePairDialog({ type, defaults, close }: TypePairDialogProps) {
  const start = type.pair ?? defaults;
  const form = useForm<TypePairForm, unknown, TypePairFormOutput>({
    resolver: zodResolver(typePairForm),
    mode: "onChange",
    defaultValues: {
      minMarkupPercent: String(start.minMarkupPercent),
      targetMarkupPercent: String(start.targetMarkupPercent),
      note: "",
    },
  });
  const save = useSaveTypePair();
  const gate = useImpactGate();
  const [error, setError] = useState<string | null>(null);
  const { requestClose, discardDialog } = useConfirmDiscard(
    form.formState.isDirty,
    save.isPending,
    close,
  );
  const parsed = typePairForm.safeParse(useWatch({ control: form.control }));
  const samePair =
    parsed.success &&
    type.pair !== null &&
    parsed.data.minMarkupPercent === type.pair.minMarkupPercent &&
    parsed.data.targetMarkupPercent === type.pair.targetMarkupPercent;
  const impactInput: ImpactInput | null = parsed.success
    ? {
        layer: "PRODUCT_TYPE",
        key: type.printProductTypeId,
        minMarkupPercent: parsed.data.minMarkupPercent,
        targetMarkupPercent: parsed.data.targetMarkupPercent,
      }
    : null;
  const impact = gate.impactOf(impactInput);
  const onError = (e: unknown) => setError(marginFormError(form.setError, FIELDS, e));
  const submit = form.handleSubmit((values) => {
    setError(null);
    if (!impact && impactInput) return gate.run(impactInput, onError);
    save.mutate(
      {
        typeId: type.printProductTypeId,
        body: { ...values, version: type.pair?.version ?? null },
      },
      { onSuccess: close, onError },
    );
  });
  return (
    <>
      <FormDialog
        open
        onOpenChange={(open) => !open && requestClose()}
        className={impact ? "sm:max-w-5xl" : undefined}
      >
        <FormDialogBody
          title={`${type.pair ? L.editPair : L.setPair} · ${type.name}`}
          submitLabel={impact ? L.save : L.preview}
          canSubmit={form.formState.isValid && !samePair}
          isPending={save.isPending || gate.isPending}
          error={error}
          onSubmit={() => void submit()}
          onCancel={requestClose}
        >
          <div className="grid grid-cols-2 gap-3">
            <PolicyField
              id="type-min"
              label={L.min}
              required
              suffix="%"
              decimal
              registration={form.register("minMarkupPercent")}
              error={form.formState.errors.minMarkupPercent?.message}
            />
            <PolicyField
              id="type-target"
              label={L.target}
              required
              suffix="%"
              decimal
              registration={form.register("targetMarkupPercent")}
              error={form.formState.errors.targetMarkupPercent?.message}
            />
          </div>
          <PolicyField
            id="type-note"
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
