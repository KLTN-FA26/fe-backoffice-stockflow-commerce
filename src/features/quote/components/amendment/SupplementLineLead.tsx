"use client";

import { QUOTE_SUPPLEMENT_LABELS as L } from "@/constants/labels-quote-amendment";
import { formatMoney } from "@/lib/format/money";
import { Badge } from "@/components/ui/badge";

import type { SupplementLineRole } from "@/constants/quote-amendments";
import type { OrderLineBefore } from "@/features/quote/supplement-form";

const TONE: Record<SupplementLineRole, string> = {
  KEEP: "text-ink-secondary",
  CHANGE: "text-warning-ink border-warning/40",
  ADD: "text-positive-ink border-positive/40",
};

/** Dưới tên hàng của form báo giá bổ sung: vai trò của dòng, và dòng đơn như trước khi đổi. */
export function SupplementLineLead({
  role,
  before,
}: {
  role: SupplementLineRole;
  before: OrderLineBefore | undefined;
}) {
  return (
    <span className="mt-1.5 flex flex-col items-start gap-1">
      <Badge variant="outline" className={TONE[role]}>
        {L.roles[role]}
      </Badge>
      {role === "CHANGE" && before && (
        <span className="text-ink-tertiary text-xs">
          {L.lineBefore(
            before.cartons?.toLocaleString("vi-VN") ?? "—",
            before.unitPrice != null ? formatMoney(before.unitPrice, "VND") : "—",
          )}
        </span>
      )}
    </span>
  );
}
