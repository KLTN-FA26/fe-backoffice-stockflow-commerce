"use client";

import { COST_REQUEST_PERMISSIONS } from "@/constants";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Calculator } from "lucide-react";
import { useForm } from "react-hook-form";

import { ASK_COST_LABELS as L } from "@/constants/labels-cost-request";
import { useCan } from "@/lib/auth/components/Can";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { costErrorMessage } from "../errors";
import { askFormSchema, normalizeSku, parseCartonCounts } from "../input-schemas";
import { useAskCost } from "../mutations";
import { NOTE } from "./shared";

import type { CostRequest } from "../types";

export interface AskCostButtonProps {
  /** The customer SKU (`CUSTOMER_SKU_NOT_FOUND` otherwise). */
  sku: string;
  /** Counts to start the form with (e.g. the quote line's breaks); the user may change them. */
  cartons?: readonly number[];
  /** The quote this ask is for — a DRAFT quote of the SKU's customer, else INVALID_QUOTE_TRANSITION. */
  quoteId?: string;
  disabled?: boolean;
  onAsked?: (request: CostRequest) => void;
}

/**
 * "Xin giá vốn" (`POST /cost-requests {sku, cartons[], quoteId?}`, `sales-cost-requests:CREATE`): joins the SKU's open
 * request or opens one; the Accountant is told. Renders nothing without the permission.
 */
export function AskCostButton({
  sku,
  cartons = [],
  quoteId,
  disabled,
  onAsked,
}: AskCostButtonProps) {
  // UI only — the BE re-checks the permission and that the user acts for the customer
  const canAsk = useCan(COST_REQUEST_PERMISSIONS.create);
  const [open, setOpen] = useState(false);
  const ask = useAskCost();
  const form = useForm<{ cartons: string }>({
    resolver: zodResolver(askFormSchema),
    mode: "onChange",
    defaultValues: { cartons: cartons.join(", ") },
  });
  if (!canAsk) return null;
  const close = () => {
    if (ask.isPending) return;
    setOpen(false);
    ask.reset();
  };
  const submit = form.handleSubmit((values) => {
    const counts = parseCartonCounts(values.cartons);
    if (!counts || ask.isPending) return;
    ask.mutate(
      { sku: normalizeSku(sku), cartons: counts, ...(quoteId ? { quoteId } : {}) },
      {
        onSuccess: (request) => {
          setOpen(false);
          onAsked?.(request);
        },
      },
    );
  });

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <Calculator className="size-3.5" /> {L.button}
      </Button>
      {open && (
        <FormDialog open onOpenChange={(next) => !next && close()}>
          <FormDialogBody
            title={L.title}
            description={L.description(normalizeSku(sku))}
            submitLabel={L.submit}
            canSubmit={form.formState.isValid}
            isPending={ask.isPending}
            error={ask.error ? costErrorMessage(ask.error) : null}
            onSubmit={() => void submit()}
            onCancel={close}
          >
            <div className="space-y-1">
              <Label htmlFor="ask-cost-cartons" className="text-ink-secondary text-xs font-medium">
                {L.cartons}
              </Label>
              <Input
                id="ask-cost-cartons"
                inputMode="numeric"
                autoComplete="off"
                {...form.register("cartons")}
                className={`${FORM_INPUT_CLASS} tabular-nums`}
              />
              <p className={NOTE}>{L.cartonsHint}</p>
              {form.formState.errors.cartons && (
                <p className="text-danger text-xs">{form.formState.errors.cartons.message}</p>
              )}
            </div>
          </FormDialogBody>
        </FormDialog>
      )}
    </>
  );
}
