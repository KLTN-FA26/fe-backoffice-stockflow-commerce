"use client";

import { Plus, Undo2 } from "lucide-react";

import { QUOTE_SUPPLEMENT_LABELS as L } from "@/constants/labels-quote-amendment";
import { formatMoney } from "@/lib/format/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { MONO } from "../copy";

import type { SupplementLines } from "./useSupplementLines";

const money = (value: number | null) => (value == null ? "—" : formatMoney(value, "VND"));

/**
 * Dưới bảng dòng của báo giá bổ sung: thêm SKU mới của dự án, các dòng đơn đã bỏ (gạch ngang, "Giữ lại" để khôi phục) và
 * tổng của đơn trước bổ sung — tổng sau là tạm tính ngay dưới.
 */
export function SupplementLinesFooter({ editor }: { editor: SupplementLines }) {
  return (
    <div className="space-y-3 border-t border-(--table-line) px-4 py-3 text-sm">
      <p className="text-ink-secondary text-xs">{L.editorHint}</p>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="gap-1.5"
        onClick={editor.addLine}
      >
        <Plus className="size-3.5" aria-hidden />
        {L.addSku}
      </Button>
      {editor.removed.length > 0 && (
        <section aria-label={L.removedTitle}>
          <h3 className="text-ink-primary mb-1 text-[0.8125rem] font-semibold">{L.removedTitle}</h3>
          <ul className="space-y-1">
            {editor.removed.map((line) => (
              <li key={line.orderLineId} className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="text-danger border-danger/40">
                  {L.roles.REMOVE}
                </Badge>
                <span className={`text-ink-tertiary line-through ${MONO}`}>
                  {L.removedLine(
                    line.sku,
                    line.cartons?.toLocaleString("vi-VN") ?? "—",
                    money(line.unitPrice),
                  )}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1"
                  aria-label={`${L.restore} ${line.sku}`}
                  onClick={() => editor.restore(line.orderLineId)}
                >
                  <Undo2 className="size-3.5" aria-hidden />
                  {L.restore}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <dl className="text-ink-secondary flex flex-wrap gap-x-4 gap-y-1 text-xs">
        <dt className="font-semibold">{L.totalsBeforeTitle}</dt>
        <dd>
          {L.orderTotal}: <span className={MONO}>{money(editor.orderTotalBefore)}</span>
        </dd>
        <dd>
          {L.shippingFee}: <span className={MONO}>{money(editor.shippingFeeBefore)}</span>
        </dd>
        <dd>{L.totalsAfterHint}</dd>
      </dl>
    </div>
  );
}
