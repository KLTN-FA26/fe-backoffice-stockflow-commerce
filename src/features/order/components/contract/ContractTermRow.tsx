"use client";

import { cn } from "cn";

import { CONTRACT_ESIGN_LABELS } from "@/constants/contract-esign";
import {
  CONTRACT_FORM_LABELS,
  CONTRACT_TERM_FACTS,
  contractTermText,
} from "@/constants/labels-contract-form";

import { FACT_LABEL_CLASS } from "@/components/shared/fact-classes";
import { FORM_INPUT_CLASS, RequiredMark } from "@/components/shared/FormField";
import { InfoTip } from "@/components/shared/InfoTip";
import { Input } from "@/components/ui/input";

import type { UseFormReturn } from "react-hook-form";
import type { ContractFormOutput, ContractFormValues } from "../../sales-contract-form";

/** One figure of the terms: its name, its box with the unit inside, and beside it what the standard contract says there. */
export function ContractTermRow({
  form,
  term,
  id,
  name = CONTRACT_TERM_FACTS[term].label,
  required = false,
  hint,
  standard,
  placeholder,
  maxLength,
}: {
  form: UseFormReturn<ContractFormValues, unknown, ContractFormOutput>;
  term: keyof typeof CONTRACT_TERM_FACTS;
  id: string;
  /** What a screen reader calls the box, where it says more than the label on the page (the unit). */
  name?: string;
  required?: boolean;
  /** What the term means, behind an (i): read out with the box. */
  hint?: string;
  /** The standard's own figure, given only while this one departs from it (what a Sales Manager has to approve). */
  standard?: string | null;
  placeholder?: string;
  maxLength?: number;
}) {
  const { label, unit } = CONTRACT_TERM_FACTS[term];
  const error = form.formState.errors[term]?.message;
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`, standard && `${id}-standard`];
  return (
    <>
      <dt className={cn(FACT_LABEL_CLASS, "flex min-h-9 items-center gap-1")}>
        <label htmlFor={id}>
          {label} {required && <RequiredMark />}
        </label>
        {hint && <InfoTip label={CONTRACT_FORM_LABELS.explain(label)} text={hint} />}
      </dt>
      <dd className="min-w-0">
        <div className="flex items-center gap-3">
          <div className="relative w-28 shrink-0">
            <Input
              {...form.register(term)}
              id={id}
              aria-label={name === label ? undefined : name}
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy.filter(Boolean).join(" ") || undefined}
              inputMode="numeric"
              autoComplete="off"
              placeholder={placeholder}
              maxLength={maxLength}
              className={cn(FORM_INPUT_CLASS, "pr-14 text-right tabular-nums")}
            />
            {/* One width for every unit: the figures of the six boxes end on one line, and so do the units begin. */}
            <span
              aria-hidden="true"
              className="text-ink-secondary pointer-events-none absolute inset-y-0 right-2.5 flex w-9 items-center text-xs"
            >
              {unit}
            </span>
          </div>
          {standard && (
            <span id={`${id}-standard`} className="text-warning-ink text-xs">
              {CONTRACT_ESIGN_LABELS.standard(contractTermText(term, standard))}
            </span>
          )}
        </div>
        {hint && (
          <span id={`${id}-hint`} className="sr-only">
            {hint}
          </span>
        )}
        {error && (
          <p id={`${id}-error`} role="alert" className="text-danger mt-1 text-xs">
            {error}
          </p>
        )}
      </dd>
    </>
  );
}
