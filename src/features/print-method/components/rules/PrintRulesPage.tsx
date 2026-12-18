"use client";

import { useState } from "react";
import { parseAsString, useQueryState } from "nuqs";
import { Search } from "lucide-react";

import { PRINT_METHOD_PERMISSIONS, PRINT_RULES_LABELS as R } from "@/constants";

import { ApiError } from "@/lib/api/error";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { printMethodErrorMessage } from "@/features/print-method/errors";
import { printMethodActions } from "@/features/print-method/lifecycle";
import { useEffectiveRules } from "@/features/print-method/rules-queries";

import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { EmptyState } from "@/components/shared/EmptyState";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { Notice } from "@/components/shared/Notice";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { HistoryLink } from "../history/HistoryLink";
import { EffectiveTemplateCard } from "./EffectiveTemplateCard";
import { ExceptionsPanel } from "./ExceptionsPanel";

const SKU_ID = "print-rules-sku";

function PrintRulesContent() {
  const actions = printMethodActions(usePermissionChecker());
  const [sku, setSku] = useQueryState("sku", parseAsString.withDefault(""));
  const [typed, setTyped] = useState(sku);
  // URL đổi (mở link có `?sku=`, back / forward) → ô nhập theo URL (react.dev "adjusting state when a prop changes").
  const [shownSku, setShownSku] = useState(sku);
  if (sku !== shownSku) {
    setShownSku(sku);
    setTyped(sku);
  }
  const query = useEffectiveRules(sku);
  const notFound = query.error instanceof ApiError && query.error.status === 404;

  return (
    <div className="surface-soft surface-compact space-y-4">
      <h1 className="sr-only">{R.title}</h1>
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void setSku(typed.trim().toUpperCase() || null);
        }}
      >
        <div className="flex max-w-md flex-1 flex-col gap-1.5">
          <Label htmlFor={SKU_ID} className={FIELD_LABEL_CLASS}>
            {R.skuLabel}
          </Label>
          <Input
            id={SKU_ID}
            value={typed}
            placeholder={R.skuPlaceholder}
            className={`${FORM_INPUT_CLASS} font-[family-name:var(--font-mono)]`}
            onChange={(event) => setTyped(event.target.value)}
          />
        </div>
        <Button type="submit" size="sm" className="gap-1.5">
          <Search className="size-3.5" aria-hidden />
          {R.search}
        </Button>
      </form>
      {!sku && <EmptyState title={R.prompt} />}
      {sku && query.isPending && <PageSkeleton variant="detail" />}
      {notFound && <EmptyState title={R.notFound} />}
      {query.isError && !notFound && (
        <Notice tone="danger">{printMethodErrorMessage(query.error)}</Notice>
      )}
      {query.data && (
        <>
          <p className="text-ink-primary text-[0.8125rem]">
            <span className="font-[family-name:var(--font-mono)]">{query.data.sku}</span>
            {query.data.variantName && (
              <span className="text-ink-secondary"> · {query.data.variantName}</span>
            )}
          </p>
          <HistoryLink filter={{ variant: query.data.variantId }} />
          {query.data.templates.map((template) => (
            <EffectiveTemplateCard key={template.templateId} template={template} />
          ))}
          <ExceptionsPanel variantId={query.data.variantId} canEdit={actions.edit} />
        </>
      )}
    </div>
  );
}

/** Tra quy cách + ngoại lệ (FE-02 §B3, §B5): xem cần `product-print-methods:VIEW_PAGE`; sửa ngoại lệ cần UPDATE. */
export function PrintRulesPage() {
  return (
    <PermissionBoundary permissions={[PRINT_METHOD_PERMISSIONS.viewPage]}>
      <PrintRulesContent />
    </PermissionBoundary>
  );
}
