import { CREDIT_POSITION_LABELS as L } from "@/constants/labels-credit-position";

import { formatMoney } from "@/lib/format/money";
import { CELL, EmptyCell } from "@/components/shared/column-helpers";

import type { CreditPosition } from "@/lib/references/credit-positions";

/**
 * Hạn mức (dòng đầu), dư nợ phần trả sau giao (dòng dưới), phần quá hạn màu đỏ khi có. Khách không bán trả sau vẫn hiện
 * dư nợ / quá hạn nếu còn (phí huỷ chưa trả, đợt cũ).
 */
export function CreditPositionCell({ position }: { position: CreditPosition | undefined }) {
  if (!position) return <EmptyCell />;
  const { creditLimit, exposure, currency, hasOverdue, overdueAmount } = position;
  return (
    <div className="flex flex-col items-end gap-0.5 whitespace-nowrap">
      {creditLimit != null ? (
        <span className={CELL.number}>{formatMoney(creditLimit, currency)}</span>
      ) : (
        <span className={CELL.sub}>{L.noCredit}</span>
      )}
      {(creditLimit != null || exposure > 0) && (
        <span className={CELL.sub}>
          {L.exposure} {formatMoney(exposure, currency)}
        </span>
      )}
      {hasOverdue && (overdueAmount ?? 0) > 0 && (
        <span className="text-danger text-xs font-medium tabular-nums">
          {L.overdue} {formatMoney(overdueAmount ?? 0, currency)}
        </span>
      )}
    </div>
  );
}
