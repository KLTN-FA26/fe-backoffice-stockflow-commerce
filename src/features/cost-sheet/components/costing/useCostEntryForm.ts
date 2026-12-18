"use client";

import { useMemo, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { todayIso } from "@/lib/format/date-input";

import { costEntryFormSchema, emptyCostEntry, toEnterCostsBody } from "../../costing-input";
import { costEntryFieldErrors, costErrorMessage } from "../../errors";
import { useEnterPricingCosts } from "../../mutations";

import type { CostEntryFormValues } from "../../costing-input";
import type { CostingFacts } from "../../types";

type FieldPath = "validUntil" | "note" | `lines.${number}.unitCost`;

/**
 * State of one cost entry (`POST /pricing-requests/{id}/costs`), sent with the version of the facts read: a request
 * changed meanwhile answers OPTIMISTIC_LOCK and the screen reloads. The BE's field errors land on their row or field;
 * anything else is its message under the form.
 */
export function useCostEntryForm(facts: CostingFacts) {
  const today = todayIso();
  const schema = useMemo(() => costEntryFormSchema(today), [today]);
  const form = useForm<CostEntryFormValues>({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: emptyCostEntry(facts),
  });
  const [error, setError] = useState<string | null>(null);
  const enter = useEnterPricingCosts();
  const inFlight = useRef(false);

  const submit = () =>
    form.handleSubmit((values) => {
      if (enter.isPending || inFlight.current) return;
      inFlight.current = true;
      setError(null);
      enter.mutate(
        { id: facts.pricingRequestId, body: toEnterCostsBody(values, facts.version) },
        {
          onError: (e) => {
            const placed = costEntryFieldErrors(e);
            for (const { path, message } of placed)
              form.setError(path as FieldPath, { type: "server", message });
            setError(placed.length > 0 ? null : costErrorMessage(e));
          },
          onSettled: () => {
            inFlight.current = false;
          },
        },
      );
    })();

  return { form, error, isPending: enter.isPending, submit, today };
}
