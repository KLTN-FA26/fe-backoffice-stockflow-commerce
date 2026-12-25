"use client";

import { useState } from "react";

import { PLATE_PRICE_LABELS as L } from "@/constants/labels-plate-price";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { platePriceErrorMessage } from "../errors";
import { useRemovePlatePrice } from "../mutations";
import { moneyOrDash, platePriceName } from "../selectors";

import type { PricedRow } from "../types";

/** Removing a price: sets already priced keep their cost, the next ones follow the general price or wait for one. */
export function RemovePlatePriceDialog({ row, close }: { row: PricedRow; close: () => void }) {
  const remove = useRemovePlatePrice();
  const [error, setError] = useState<string | null>(null);
  const submit = () => {
    setError(null);
    remove.mutate(
      { id: row.price.id, version: row.price.version },
      { onSuccess: close, onError: (e) => setError(platePriceErrorMessage(e)) },
    );
  };
  return (
    <FormDialog open onOpenChange={(open) => !open && !remove.isPending && close()}>
      <FormDialogBody
        title={`${L.removePrice} · ${platePriceName(row)}`}
        description={`${L.unitPrice}: ${moneyOrDash(row.price.unitPrice)}`}
        submitLabel={L.removePrice}
        danger
        canSubmit
        isPending={remove.isPending}
        error={error}
        onSubmit={submit}
        onCancel={close}
      />
    </FormDialog>
  );
}
