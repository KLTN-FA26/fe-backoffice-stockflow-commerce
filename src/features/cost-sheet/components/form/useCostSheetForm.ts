"use client";

import { useMemo, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { todayIso } from "@/lib/format/date-input";

import { costErrorMessage, costSheetFieldErrors } from "../../errors";
import { costSheetFormSchema, toEnterBody } from "../../input-schemas";
import { useEnterCostSheet } from "../../mutations";

import type { CostSheetFormValues } from "../../input-schemas";
import type { CostSheet } from "../../types";

/**
 * State of one cost sheet entry (`POST /cost-sheets`). Every save is a new sheet: nothing to be stale against, so no
 * version. The BE's field errors go to their field (`breaks.*` above the rows, `sku` on the SKU); anything else is the
 * BE's message under the form.
 */
export function useCostSheetForm({
  initial,
  onSaved,
}: {
  initial: CostSheetFormValues;
  onSaved: (sheet: CostSheet) => void;
}) {
  const today = todayIso();
  const schema = useMemo(() => costSheetFormSchema(today), [today]);
  const form = useForm<CostSheetFormValues>({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: initial,
  });
  const [error, setError] = useState<string | null>(null);
  const enter = useEnterCostSheet();
  const inFlight = useRef(false);

  const submit = () =>
    form.handleSubmit((values) => {
      if (enter.isPending || inFlight.current) return;
      inFlight.current = true;
      setError(null);
      enter.mutate(toEnterBody(values), {
        onSuccess: (sheet) => onSaved(sheet),
        onError: (e) => {
          const placed = costSheetFieldErrors(e);
          for (const { path, message } of placed) {
            if (path === "breaks") form.setError("breaks", { type: "server", message });
            else
              form.setError(path as "sku" | "validFrom" | "validUntil" | "note", {
                type: "server",
                message,
              });
          }
          setError(placed.length > 0 ? null : costErrorMessage(e));
        },
        onSettled: () => {
          inFlight.current = false;
        },
      });
    })();

  return { form, error, isPending: enter.isPending, submit, today };
}
