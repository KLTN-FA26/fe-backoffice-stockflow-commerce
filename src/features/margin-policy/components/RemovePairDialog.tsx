"use client";

import { useState } from "react";

import {
  MARGIN_POLICY_LABELS as L,
  MARGIN_POLICY_MESSAGES as M,
} from "@/constants/labels-margin-policy";
import { MARGIN_POLICY_LIMITS as N } from "@/constants/margin-policy";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { fieldA11y, FORM_INPUT_CLASS, FormField } from "@/components/shared/FormField";
import { Input } from "@/components/ui/input";

import { marginErrorMessage } from "../errors";
import { useRemoveTypePair } from "../mutations";
import { ImpactPreview } from "./ImpactPreview";
import { useImpactGate } from "./useImpactGate";

import type { ImpactInput, MarginDefaults, ProductTypePolicy } from "../types";

interface RemovePairDialogProps {
  type: ProductTypePolicy & { pair: NonNullable<ProductTypePolicy["pair"]> };
  defaults: MarginDefaults;
  close: () => void;
}

/**
 * Removing a type's pair makes it follow the company's: previewed as the type's pair set to the company's, which is
 * what the drafts would read afterwards. The note is optional (`deleteProductType`), at most 500 characters.
 */
export function RemovePairDialog({ type, defaults, close }: RemovePairDialogProps) {
  const remove = useRemoveTypePair();
  const gate = useImpactGate();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const trimmed = note.trim();
  const tooLong = trimmed.length > N.note;
  const input: ImpactInput = {
    layer: "PRODUCT_TYPE",
    key: type.printProductTypeId,
    minMarkupPercent: defaults.minMarkupPercent,
    targetMarkupPercent: defaults.targetMarkupPercent,
  };
  const impact = gate.impactOf(input);
  const onError = (e: unknown) => setError(marginErrorMessage(e));
  const submit = () => {
    setError(null);
    if (!impact) return gate.run(input, onError);
    remove.mutate(
      { typeId: type.printProductTypeId, version: type.pair.version, note: trimmed || null },
      { onSuccess: close, onError },
    );
  };
  const busy = remove.isPending || gate.isPending;
  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && !busy && close()}
      className={impact ? "sm:max-w-5xl" : undefined}
    >
      <FormDialogBody
        title={`${L.removePair} · ${type.name}`}
        description={L.removeDescription}
        submitLabel={impact ? L.removePair : L.preview}
        danger={impact !== null}
        canSubmit={!tooLong}
        isPending={busy}
        error={error}
        onSubmit={submit}
        onCancel={close}
      >
        <FormField id="remove-note" label={L.note} error={tooLong ? M.noteLength : undefined}>
          <Input
            className={FORM_INPUT_CLASS}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            {...fieldA11y("remove-note", tooLong ? M.noteLength : undefined)}
          />
        </FormField>
        {impact && <ImpactPreview impact={impact} />}
      </FormDialogBody>
    </FormDialog>
  );
}
