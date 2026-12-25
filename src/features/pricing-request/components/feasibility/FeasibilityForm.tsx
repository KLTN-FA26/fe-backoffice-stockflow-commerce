"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { ADMIN_ROUTES } from "@/constants";
import {
  PRICING_REQUEST_DETAIL_LABELS as D,
  PRICING_REQUEST_LABELS as L,
} from "@/constants/labels-pricing-request";
import { PRICING_FEASIBILITY_LABELS as F } from "@/constants/labels-pricing-request-form";
import { PRICING_REQUEST_LIMITS } from "@/constants/quote-costing";

import { FORM_BAR_ACTION_CLASS, FormBottomBar } from "@/components/backoffice/FormBottomBar";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { FormErrorNotice } from "@/components/shared/FormErrorNotice";
import { FormField } from "@/components/shared/FormField";
import { toast } from "@/components/shared/Toast";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Textarea } from "@/components/ui/textarea";

import { pricingErrorMessage } from "../../errors";
import { feasibilityFormSchema } from "../../input-schemas";
import { useConfirmFeasibility } from "../../mutations";

import type { PricingRequest } from "../../types";

/**
 * §3.1 "Đáp ứng được": a note (optional, ≤ 1000) and the one primary button. 409 PRICING_REQUEST_NO_WAREHOUSE is shown on
 * top of the form (no active warehouse prints every line); the way out is "Trả lại Sale" in the header.
 */
export function FeasibilityForm({ request }: { request: PricingRequest }) {
  const router = useRouter();
  const confirm = useConfirmFeasibility();
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const submit = () => {
    const parsed = feasibilityFormSchema.safeParse({ note });
    if (!parsed.success) {
      setNoteError(parsed.error.issues[0]?.message);
      return;
    }
    setNoteError(undefined);
    setFormError(null);
    confirm.mutate(
      { id: request.id, version: request.version, note: parsed.data.note.trim() || null },
      {
        onSuccess: (answer) => {
          toast.success(
            answer.status === "COSTED" && answer.costed?.reusedFromNumber
              ? D.reusedFrom(answer.costed.reusedFromNumber)
              : L.toasts.confirmed,
          );
          router.push(ADMIN_ROUTES.pricingRoutes.list);
        },
        onError: (error) => setFormError(pricingErrorMessage(error)),
      },
    );
  };
  return (
    <form className="space-y-5" onSubmit={(event) => (event.preventDefault(), submit())}>
      <FormErrorNotice message={formError} />
      <DetailPanel title={F.confirmTitle}>
        <FormField id="feasibility-note" label={F.note} error={noteError}>
          <Textarea
            id="feasibility-note"
            value={note}
            placeholder={F.notePlaceholder}
            maxLength={PRICING_REQUEST_LIMITS.feasibilityNoteMax}
            onChange={(event) => setNote(event.target.value)}
            className={FORM_TEXTAREA_CLASS}
          />
        </FormField>
      </DetailPanel>
      <FormBottomBar>
        <button
          type="button"
          className={`border ${FORM_BAR_ACTION_CLASS.outline}`}
          onClick={() => router.push(ADMIN_ROUTES.pricingRoutes.list)}
        >
          {F.back}
        </button>
        <button
          type="submit"
          className={FORM_BAR_ACTION_CLASS.primary}
          disabled={confirm.isPending}
        >
          {confirm.isPending ? F.confirming : F.confirm}
        </button>
      </FormBottomBar>
    </form>
  );
}
