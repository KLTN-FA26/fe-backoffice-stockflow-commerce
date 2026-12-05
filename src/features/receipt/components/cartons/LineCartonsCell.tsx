"use client";

import { useState } from "react";
import { Printer } from "lucide-react";

import { RECEIPT_CARTON_LABELS as L } from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { canPrintCartonLabels } from "@/features/receipt/carton-actions";
import { liveCartons } from "@/features/receipt/carton-selectors";

import { LineCartonsPanel } from "./LineCartonsPanel";
import { PrintLabelsDialog } from "./PrintLabelsDialog";

import type { ReceiptLineDto } from "@/features/receipt/types";

/**
 * Ô "Thùng / Lẻ" của bảng dòng nhận: số thùng + hàng lẻ, bấm mở panel thùng (in / in lại nhãn). Dòng không có thùng
 * hiện "—" (toàn bộ là hàng lẻ). Có quyền in → nút máy in cạnh bên in nhãn cả dòng, không cần mở panel.
 */
export function LineCartonsCell({ line }: { line: ReceiptLineDto }) {
  const [open, setOpen] = useState(false);
  const [printing, setPrinting] = useState(false);
  const canPrint = canPrintCartonLabels(line, usePermissionChecker());
  if (line.packages.length === 0) {
    return <span className="text-ink-tertiary">—</span>;
  }
  return (
    <span className="inline-flex items-center gap-1.5">
      <button
        type="button"
        aria-label={L.openCartons(line.sku ?? "")}
        onClick={() => setOpen(true)}
        className="text-accent-text focus-visible:ring-border-strong rounded-[var(--r-sm)] font-medium tabular-nums hover:underline focus-visible:ring-2 focus-visible:outline-none"
      >
        {L.cellSummary(line.packages.length, line.looseQuantity)}
      </button>
      {canPrint && (
        <button
          type="button"
          aria-label={L.printLineAria(line.sku ?? "")}
          title={L.printLine}
          onClick={() => setPrinting(true)}
          className="text-ink-secondary hover:text-ink-primary hover:bg-bg-muted focus-visible:ring-border-strong inline-flex size-6 items-center justify-center rounded-[var(--r-sm)] focus-visible:ring-2 focus-visible:outline-none"
        >
          <Printer className="size-3.5" />
        </button>
      )}
      {open && <LineCartonsPanel line={line} open onClose={() => setOpen(false)} />}
      {printing && (
        <PrintLabelsDialog
          target={{ receiptLineId: line.id, count: liveCartons(line).length }}
          onClose={() => setPrinting(false)}
        />
      )}
    </span>
  );
}
