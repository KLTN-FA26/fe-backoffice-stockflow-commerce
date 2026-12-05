"use client";

import { UI_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { LayeredDialogContent } from "@/components/shared/LayeredDialogContent";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { CartonPrintSet } from "@/features/fulfillment/carton-check-types";

const H = UI_LABELS.cartonCheck.printSet.history;

/**
 * "Lịch sử in (n lần)": mọi lần in mẫu in của phiên, cũ trước — ai in, lúc nào, bao nhiêu nhãn (BE `printSetHistory`, đọc
 * từ `fulfillment.pack_print_set`, chỉ thêm không sửa). Chỉ xem.
 */
export function PrintHistoryDialog({
  prints,
  onClose,
}: {
  prints: readonly CartonPrintSet[];
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <LayeredDialogContent className="border-border-default bg-bg-surface gap-0 rounded-[var(--r-xl)] border p-0 shadow-[var(--sh-lg)] ring-0 sm:max-w-[520px]">
        <DialogHeader className="border-border-default gap-1 border-b px-5 py-4">
          <DialogTitle className="text-ink-primary text-[1.05rem] font-semibold">
            {H.title}
          </DialogTitle>
          <DialogDescription className="text-ink-secondary text-[0.8125rem] leading-relaxed">
            {H.description}
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[min(60vh,520px)] overflow-y-auto px-5 py-4">
          {prints.length === 0 ? (
            <p className="text-ink-secondary text-[0.8125rem]">{H.empty}</p>
          ) : (
            <table className="w-full text-[0.8125rem]">
              <thead>
                <tr className="text-ink-tertiary text-left text-xs">
                  <th className="pb-2 font-medium">#</th>
                  <th className="pb-2 font-medium">{H.when}</th>
                  <th className="pb-2 font-medium">{H.who}</th>
                  <th className="pb-2 text-right font-medium">{H.count}</th>
                </tr>
              </thead>
              <tbody>
                {prints.map((print, index) => (
                  <tr
                    key={`${print.printedAt}-${index}`}
                    className="border-border-default border-t"
                  >
                    <td className="text-ink-tertiary py-2 pr-3 tabular-nums">{index + 1}</td>
                    <td className="text-ink-primary py-2 pr-3 tabular-nums">
                      {formatDateTime(print.printedAt)}
                    </td>
                    <td className="text-ink-primary py-2 pr-3">
                      {print.printedByName ?? H.unknown}
                    </td>
                    <td className="text-ink-primary py-2 text-right tabular-nums">{print.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <DialogFooter className="border-border-default bg-bg-subtle mx-0 mb-0 rounded-b-[var(--r-xl)] border-t px-5 py-3">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            {H.close}
          </Button>
        </DialogFooter>
      </LayeredDialogContent>
    </Dialog>
  );
}
