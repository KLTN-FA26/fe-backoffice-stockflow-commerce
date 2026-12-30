"use client";

import { useState } from "react";
import { useWatch } from "react-hook-form";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";

/**
 * Whether a line shows its surcharge row: once it has one, or once Sales ask for it ("Thêm phụ phí"). Most lines have
 * none, and an empty row under every product reads as something still to fill in.
 */
export function useCartonSurcharge(form: UseFormReturn<QuoteFormValues>, index: number) {
  const names = [
    `lines.${index}.cartonSurchargePerCarton`,
    `lines.${index}.cartonSurchargeReason`,
  ] as const;
  const used = useWatch({ control: form.control, name: names }).some(Boolean);
  // A saved surcharge starts open: emptying its boxes one by one must not take the row away under the cursor.
  const [opened, setOpened] = useState<"saved" | "asked" | null>(used ? "saved" : null);
  return {
    shown: opened !== null || used,
    /** The row was just asked for: the cursor goes to its amount. */
    asked: opened === "asked",
    open: () => setOpened("asked"),
    close: () => {
      // The amount first: the reason alone would be refused ("both or neither").
      for (const name of names)
        form.setValue(name, "", { shouldDirty: true, shouldValidate: true });
      setOpened(null);
    },
  };
}
