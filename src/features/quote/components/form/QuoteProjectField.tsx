"use client";

import { useState } from "react";
import { useWatch } from "react-hook-form";

import { QUOTE_PROJECT_LABELS as L } from "@/constants/labels-quote-project";

import { projectSkuScope } from "@/features/quote/project-selectors";

import { FormField } from "@/components/shared/FormField";
import { OptionCombobox } from "@/components/shared/OptionCombobox";

import type { CustomerProject } from "@/features/quote/project-selectors";
import type { Quote, QuoteFormValues } from "@/features/quote/types";
import type { UseFormReturn } from "react-hook-form";

const ID = "quote-project";
const DIRTY = { shouldDirty: true, shouldValidate: true } as const;

export interface ProjectsState {
  data: readonly CustomerProject[];
  pending: boolean;
  failed: boolean;
  scopeKnown: boolean;
  retry: () => void;
}

export function QuoteProjectField({
  form,
  quote,
  projects,
}: {
  form: UseFormReturn<QuoteFormValues>;
  quote?: Quote;
  projects: ProjectsState;
}) {
  const [cleared, setCleared] = useState(false);
  const customerId = useWatch({ control: form.control, name: "customerId" }) ?? "";
  const value = useWatch({ control: form.control, name: "projectId" }) ?? "";
  const error = form.formState.errors.projectId?.message;
  const fixed = !!quote?.projectId;
  const legacy = !!quote && !quote.projectId;
  const options = projects.data.map((project) => ({
    value: project.id,
    label: project.name || L.unknownProject,
    detail: L.skuCount(project.skus.length),
  }));
  const chosen = options.find((option) => option.value.toLowerCase() === value.toLowerCase());
  const display = chosen?.label ?? (value ? (quote?.projectName ?? L.unknownProject) : "");

  const select = (next: string) => {
    form.setValue("projectId", next, DIRTY);
    const scope = projectSkuScope(projects.data, next, quote);
    let dropped = false;
    form.getValues("lines").forEach((line, index) => {
      const sku = line.sku.trim().toUpperCase();
      if (scope && sku && !scope.has(sku)) {
        form.setValue(`lines.${index}.sku`, "", { shouldDirty: true });
        dropped = true;
      }
    });
    setCleared(dropped);
  };

  const hint = fixed
    ? L.fixedHint
    : cleared
      ? L.linesCleared
      : !customerId
        ? L.needCustomer
        : value && !projects.pending && !projects.scopeKnown
          ? L.scopeUnknown
          : legacy
            ? L.legacyHint
            : L.scopeHint;
  return (
    <FormField id={ID} label={L.field} required={!legacy} error={error} hint={hint}>
      <OptionCombobox
        openOnClick
        id={ID}
        text={{
          ariaLabel: L.field,
          placeholder: customerId ? L.placeholder : L.needCustomer,
          search: L.search,
          loading: L.loading,
          empty: L.none,
          failed: L.loadFailed,
          retry: L.retry,
        }}
        displayValue={display}
        options={options}
        loading={projects.pending}
        failed={projects.failed}
        onRetry={projects.retry}
        onSelect={select}
        onClear={fixed ? undefined : () => form.setValue("projectId", "", DIRTY)}
        disabled={fixed || !customerId}
        hasError={!!error}
        describedBy={[error ? `${ID}-error` : null, `${ID}-hint`].filter(Boolean).join(" ")}
      />
    </FormField>
  );
}
