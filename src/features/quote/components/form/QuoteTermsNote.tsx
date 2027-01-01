"use client";

import { useWatch } from "react-hook-form";

import { QUOTE_DOCUMENT_LABELS as D } from "@/constants/labels-quote-document";

import { QuoteTermsText } from "../document/QuoteTermsText";
import { LINE_ACTION } from "./line-cell-classes";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";

/**
 * The own terms an older quote still carries. The box to write them is gone (owner 30/12/2026: the standing terms are on
 * the PDF already, the contract has its own), but these words are printed for the customer: they stay readable, are saved
 * untouched, and can be taken off.
 */
export function QuoteTermsNote({ form }: { form: UseFormReturn<QuoteFormValues> }) {
  const terms = useWatch({ control: form.control, name: "terms" });
  if (!terms?.trim()) return null;
  return (
    <div className="space-y-1">
      <QuoteTermsText terms={terms} />
      <button
        type="button"
        className={LINE_ACTION}
        onClick={() => form.setValue("terms", "", { shouldDirty: true })}
      >
        {D.terms.remove}
      </button>
    </div>
  );
}
