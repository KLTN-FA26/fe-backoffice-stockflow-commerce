"use client";

import { useState } from "react";
import Link from "next/link";

import {
  COST_REQUEST_LABELS,
  QUOTE_REQUEST_COSTING_LABELS as Q,
} from "@/constants/labels-cost-request";
import { COST_SHEET_FORM_LABELS as F } from "@/constants/labels-cost-sheet";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { StatusTag } from "@/components/shared/StatusTag";
import { Button } from "@/components/ui/button";

import { COST_ROUTES } from "../../pending-shared";
import { breaksAscending, cartonsText, formForRequest } from "../../selectors";
import { CostSheetFormFields } from "../form/CostSheetFormFields";
import { useCostSheetForm } from "../form/useCostSheetForm";
import { CostRequestStatusDot } from "../shared";

import type { QuoteRequestEntry, SheetSummary } from "../../types";

function SheetLine({ title, sheet }: { title: string; sheet: SheetSummary }) {
  return (
    <p className="text-xs tabular-nums">
      <span className="text-ink-secondary">{title}: </span>
      {breaksAscending(sheet.breaks)
        .map((b) => `${formatNumber(b.minCartons)}: ${formatMoney(b.unitCost, "VND")}`)
        .join(" · ")}
    </p>
  );
}

/**
 * One SKU of the quote request, with its own form and its own "Lưu" (each save is one `POST /cost-sheets`): the newest
 * sheet's breaks with their costs, plus the counts asked that are not breaks yet, cost blank.
 */
export function SkuCostCard({ entry }: { entry: QuoteRequestEntry }) {
  const { request, currentSheet, revisionOfSheet } = entry;
  const [savedId, setSavedId] = useState<string | null>(null);
  const editor = useCostSheetForm({
    initial: formForRequest(request.sku, request.cartons, currentSheet),
    onSaved: (sheet) => setSavedId(sheet.id),
  });
  const idPrefix = `qr-${request.id}`;

  return (
    <DetailPanel
      title={request.sku}
      description={Q.asked(cartonsText(request.cartons))}
      actions={<CostRequestStatusDot status={request.status} />}
    >
      <div className="space-y-4">
        {request.revisionOf && (
          <StatusTag tone="warning">
            {COST_REQUEST_LABELS.revisionOf(request.revisionOf.sku)}
          </StatusTag>
        )}
        {currentSheet && <SheetLine title={F.current} sheet={currentSheet} />}
        {revisionOfSheet && <SheetLine title={F.revisionSheet} sheet={revisionOfSheet} />}
        {savedId ? (
          <p className="flex items-center gap-2 text-xs">
            <StatusTag tone="positive">{Q.done}</StatusTag>
            <Link
              href={COST_ROUTES.sheet(savedId)}
              className="text-accent-text font-medium hover:underline"
            >
              {F.saved}
            </Link>
          </p>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void editor.submit();
            }}
          >
            <CostSheetFormFields
              form={editor.form}
              idPrefix={idPrefix}
              today={editor.today}
              skuLocked
            />
            {editor.error && (
              <p role="alert" className="text-danger text-xs">
                {editor.error}
              </p>
            )}
            <Button
              type="submit"
              size="sm"
              disabled={!editor.form.formState.isValid || editor.isPending}
            >
              {F.save}
            </Button>
          </form>
        )}
      </div>
    </DetailPanel>
  );
}
