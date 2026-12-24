"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { PLATE_PRICE_LABELS as L } from "@/constants/labels-plate-price";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { fieldA11y, FORM_INPUT_CLASS, FormField } from "@/components/shared/FormField";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { useConfirmDiscard } from "@/components/shared/useConfirmDiscard";
import { Input } from "@/components/ui/input";

import { platePriceFormError } from "../errors";
import { platePriceForm } from "../form-schemas";
import { useSavePlatePrice } from "../mutations";
import { platePriceName } from "../selectors";
import { ProductTypeField } from "./ProductTypeField";

import type { PlatePriceForm, PlatePriceFormOutput, PlatePriceRow } from "../types";

interface PlatePriceDialogProps {
  row: PlatePriceRow;
  /** Set = a first price for one of these product types; null = the row's own price, new or changed. */
  newTypes: { id: string; name: string }[] | null;
  close: () => void;
}

/** The price of one plate. The same price again saves nothing, so it is not offered. */
export function PlatePriceDialog({ row, newTypes, close }: PlatePriceDialogProps) {
  const price = newTypes ? null : row.price;
  const form = useForm<PlatePriceForm, unknown, PlatePriceFormOutput>({
    resolver: zodResolver(platePriceForm(newTypes !== null)),
    mode: "onChange",
    defaultValues: {
      productTypeId: newTypes ? "" : (row.productTypeId ?? ""),
      unitPrice: price ? String(price.unitPrice) : "",
      note: "",
    },
  });
  const save = useSavePlatePrice();
  const [error, setError] = useState<string | null>(null);
  const { errors, isDirty, isValid } = form.formState;
  const { requestClose, discardDialog } = useConfirmDiscard(isDirty, save.isPending, close);
  const typed = useWatch({ control: form.control, name: "unitPrice" });
  const samePrice = price !== null && Number(typed) === price.unitPrice;
  const submit = form.handleSubmit((values) => {
    setError(null);
    save.mutate(
      {
        methodCode: row.methodCode,
        productTypeId: values.productTypeId || null,
        unitPrice: values.unitPrice,
        version: price?.version ?? null,
        note: values.note,
      },
      { onSuccess: close, onError: (e) => setError(platePriceFormError(form.setError, e)) },
    );
  });
  const action = newTypes ? L.addTypePrice : price ? L.editPrice : L.setPrice;
  return (
    <>
      <FormDialog open onOpenChange={(open) => !open && requestClose()}>
        <FormDialogBody
          title={`${action} · ${newTypes ? row.methodName : platePriceName(row)}`}
          submitLabel={L.save}
          canSubmit={isValid && !samePrice}
          isPending={save.isPending}
          error={error}
          onSubmit={() => void submit()}
          onCancel={requestClose}
        >
          {newTypes && (
            <Controller
              control={form.control}
              name="productTypeId"
              render={({ field }) => (
                <ProductTypeField
                  types={newTypes}
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.productTypeId?.message}
                />
              )}
            />
          )}
          <FormField
            id="plate-price"
            label={L.unitPrice}
            required
            error={errors.unitPrice?.message}
          >
            <Controller
              control={form.control}
              name="unitPrice"
              render={({ field }) => (
                <MoneyInput
                  {...fieldA11y("plate-price", errors.unitPrice?.message)}
                  {...field}
                  echo
                />
              )}
            />
          </FormField>
          <FormField id="plate-price-note" label={L.note} error={errors.note?.message}>
            <Input
              className={FORM_INPUT_CLASS}
              autoComplete="off"
              {...form.register("note")}
              {...fieldA11y("plate-price-note", errors.note?.message)}
            />
          </FormField>
        </FormDialogBody>
      </FormDialog>
      {discardDialog}
    </>
  );
}
