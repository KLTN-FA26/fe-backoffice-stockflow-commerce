"use client";

import { LINE_PRINT_LABELS as L } from "@/constants";

import { printLayoutName } from "@/lib/domain/print-layout";
import { formatNumber } from "@/lib/format/number";

import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import type { LinePrint } from "@/lib/domain/line-print";

/**
 * Một dòng thông tin in dưới SKU (FE-02 §B9): "In lụa · Một mặt · 2 màu (2 bản)", kèm "khoảng N ngày làm việc" khi BE
 * trả (chỉ dòng đơn sản xuất) và huy hiệu "Dưới tối thiểu" khi `belowMinimum = true`. Không tự tính lại số cái — BE đã
 * tính theo thùng × cái/thùng. Cảnh báo không chặn nút, không đổi giá. Khối null → không hiện gì.
 */
export function LinePrintFacts({ print }: { print: LinePrint | null | undefined }) {
  if (!print) return null;
  const layout = printLayoutName(print.layout, print.modelKind);
  const minimum = print.minOrderQuantity;
  return (
    <span className="text-ink-secondary flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
      <span>{L.text(print.methodName, layout, print.colourCount, print.plateCount)}</span>
      {print.belowMinimum === true && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge
              variant="outline"
              tabIndex={0}
              className="border-warning/40 bg-warning/10 text-warning-ink"
            >
              {L.belowMinimum}
            </Badge>
          </TooltipTrigger>
          {minimum != null && <TooltipContent>{L.minimum(formatNumber(minimum))}</TooltipContent>}
        </Tooltip>
      )}
      {print.leadTimeDays != null && (
        <span className="basis-full">{L.leadTime(print.leadTimeDays)}</span>
      )}
    </span>
  );
}
