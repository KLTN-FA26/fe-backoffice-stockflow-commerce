"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";

import { pricingFormError } from "@/lib/validation/pricing-form-error";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { fieldA11y, FORM_INPUT_CLASS, FormField } from "@/components/shared/FormField";
import { useConfirmDiscard } from "@/components/shared/useConfirmDiscard";
import { Input } from "@/components/ui/input";

import { useCreatePlateFee, useUpdatePlateFee } from "../mutations";
import { plateForm } from "../schemas";
import { PlateProductField } from "./PlateProductField";

import type { PlateFee, PlateForm, PlateOutput } from "../types";

interface PlateFeeDialogProps {
  row: PlateFee | null;
  close: () => void;
}

export function PlateFeeDialog({ row, close }: PlateFeeDialogProps) {
  const create = useCreatePlateFee();
  const update = useUpdatePlateFee();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<PlateForm, unknown, PlateOutput>({
    resolver: zodResolver(plateForm),
    mode: "onChange",
    defaultValues: {
      productId: row?.productId ?? "",
      colourCount: row?.colourCount == null ? "" : String(row.colourCount),
      amount: row ? String(row.amount) : "",
      taxRatePercent: row?.taxRatePercent == null ? "" : String(row.taxRatePercent),
      note: "",
    },
  });
  const { requestClose, discardDialog } = useConfirmDiscard(
    form.formState.isDirty,
    create.isPending || update.isPending,
    close,
  );
  const submit = form.handleSubmit(({ productId, colourCount, ...values }) => {
    const callbacks = {
      onSuccess: close,
      onError: (e: unknown) =>
        setError(
          pricingFormError<PlateForm>(
            form.setError,
            ["productId", "colourCount", "amount", "taxRatePercent", "note"],
            e,
            "colourCount",
          ),
        ),
    };
    if (row) update.mutate({ id: row.id, body: { ...values, version: row.version } }, callbacks);
    else create.mutate({ ...values, productId: productId || null, colourCount }, callbacks);
  });
  const input = (name: "colourCount" | "amount" | "taxRatePercent" | "note", label: string) => (
    <FormField
      key={name}
      id={`plate-${name}`}
      label={label}
      error={form.formState.errors[name]?.message}
      required={name === "amount"}
    >
      <Input
        className={FORM_INPUT_CLASS}
        disabled={!!row && name === "colourCount"}
        {...fieldA11y(`plate-${name}`, form.formState.errors[name]?.message)}
        {...form.register(name)}
      />
    </FormField>
  );
  return (
    <>
      <FormDialog open onOpenChange={(open) => !open && requestClose()}>
        <FormDialogBody
          title={row ? L.edit : L.create}
          description={L.plateDescription}
          submitLabel={L.save}
          canSubmit={form.formState.isValid}
          isPending={create.isPending || update.isPending}
          error={error}
          onSubmit={() => void submit()}
          onCancel={requestClose}
        >
          <Controller
            control={form.control}
            name="productId"
            render={({ field }) => (
              <PlateProductField
                value={field.value}
                label={row?.productName ?? L.allProducts}
                disabled={!!row}
                onChange={field.onChange}
              />
            )}
          />
          {input("colourCount", L.colours)}
          {input("amount", L.amount)}
          {input("taxRatePercent", L.tax)}
          {input("note", L.note)}
        </FormDialogBody>
      </FormDialog>
      {discardDialog}
    </>
  );
}
