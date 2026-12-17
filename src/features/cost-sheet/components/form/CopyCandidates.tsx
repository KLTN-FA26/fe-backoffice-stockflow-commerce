"use client";

import { useState } from "react";
import { Copy } from "lucide-react";

import { COST_SHEET_FORM_LABELS as F } from "@/constants/labels-cost-sheet";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { MoreToggle } from "@/components/shared/MoreToggle";
import { StatusTag } from "@/components/shared/StatusTag";
import { Button } from "@/components/ui/button";

import { useCopyCandidates } from "../../queries";
import { breaksAscending } from "../../selectors";
import { COST_SHEET_COPY, MONO, NOTE } from "../shared";

import type { CopyCandidate } from "../../types";

/**
 * "Chép từ mã khác": the sheets of the SKU this one revises and of the customer's other SKUs
 * (`GET /customer-skus/{sku}/cost-copy-candidates`). Picking one fills the form; nothing is saved until "Lưu".
 */
export function CopyCandidates({
  sku,
  onPick,
}: {
  sku: string;
  onPick: (candidate: CopyCandidate) => void;
}) {
  const [open, setOpen] = useState(false);
  const query = useCopyCandidates(sku, open);

  return (
    <div className="space-y-2">
      <MoreToggle
        label={F.copyFrom}
        open={open}
        onOpenChange={setOpen}
        controls="cost-copy-candidates"
      />
      {open && (
        <div id="cost-copy-candidates" className="space-y-2">
          {query.isError ? (
            <LoadErrorState
              inline
              error={query.error}
              copy={COST_SHEET_COPY}
              onRetry={() => void query.refetch()}
            />
          ) : query.isPending ? (
            <p className={NOTE}>Đang tải…</p>
          ) : query.data.length === 0 ? (
            <p className={NOTE}>{F.copyEmpty}</p>
          ) : (
            <ul className="space-y-2">
              {query.data.map((c) => (
                <li
                  key={c.sheetId}
                  className="border-border-default flex items-start justify-between gap-3 rounded-[var(--r-sm)] border p-2"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="flex flex-wrap items-center gap-1.5">
                      <span className={MONO}>{c.sku}</span>
                      {c.revisedBy && <StatusTag tone="warning">{F.copyRevised}</StatusTag>}
                      {c.sameCustomer && <StatusTag>{F.copySameCustomer}</StatusTag>}
                    </p>
                    <p className="text-ink-secondary text-xs tabular-nums">
                      {breaksAscending(c.breaks)
                        .map(
                          (b) => `${formatNumber(b.minCartons)}: ${formatMoney(b.unitCost, "VND")}`,
                        )
                        .join(" · ")}
                    </p>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={() => onPick(c)}>
                    <Copy className="size-3.5" /> {F.useThese}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
