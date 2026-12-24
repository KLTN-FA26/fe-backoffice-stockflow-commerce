"use client";

import { useState } from "react";

import { PAYABLE_LABELS as P } from "@/constants/labels-payment-credit";
import { CUSTOMER_MONEY_PERMISSIONS } from "@/constants/payment";
import { useCan, usePermissionChecker } from "@/lib/auth/components/Can";
import { FACT_LABEL_CLASS, FACT_VALUE_CLASS } from "@/components/shared/fact-classes";

import { allowedPayableActions } from "../../credit-lifecycle";
import { useOrderPayables } from "../../credit-queries";
import { MoneyFact } from "../primitives";

import { CreditConversionDialog } from "./CreditConversionDialog";
import { PayableChoiceDialog } from "./PayableChoiceDialog";
import { PayableItem } from "./PayableItem";

import type { CustomerPayable, OrderPayables } from "../../types";

/** Bốn số của phần hoàn (BR-39, docs 15 §5.2): phải hoàn / đã hoàn / đã chuyển thành khoản trừ / còn phải hoàn. */
export function RefundFigures({ owed }: { owed: Omit<OrderPayables, "payables" | "credits"> }) {
  const figures = [
    [P.figures.refundable, owed.refundable],
    [P.figures.refunded, owed.refunded],
    [P.figures.credited, owed.credited ?? 0],
    [P.figures.remaining, owed.remaining],
  ] as const;
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
      {figures.map(([label, amount]) => (
        <div key={label} className="min-w-0">
          <dt className={FACT_LABEL_CLASS}>{label}</dt>
          <dd className={FACT_VALUE_CLASS}>
            <MoneyFact amount={amount} currency={owed.currency} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Phần hoàn của đơn (hợp đồng API P8 §C): 4 số và từng số tiền phải trả khách kèm lựa chọn của khách; Sale ghi lựa chọn /
 * khách đổi ý ngay tại đây. Chỉ gọi API khi có `payment-refunds:READ`; đơn không có gì phải trả → không vẽ gì.
 * UI-only — Backend phải re-check.
 */
export function OrderPayablesSection({
  orderId,
  showFigures = true,
}: {
  orderId: string;
  /** Trang Hoàn tiền đã có 4 số ở thẻ bên phải — chỉ cần danh sách. */
  showFigures?: boolean;
}) {
  const canRead = useCan(CUSTOMER_MONEY_PERMISSIONS.read);
  const can = usePermissionChecker();
  const query = useOrderPayables(orderId, { enabled: canRead });
  const [choosing, setChoosing] = useState<CustomerPayable | null>(null);
  const [converting, setConverting] = useState<string | null>(null);
  if (!canRead) return null;
  if (query.isPending) return <p className="text-ink-tertiary text-xs">{P.loading}</p>;
  if (query.isError) return <p className="text-ink-tertiary text-xs">{P.failed}</p>;
  const owed = query.data;
  if (owed.payables.length === 0 && owed.refundable === 0) return null;
  return (
    <section aria-label={P.title} className="space-y-2">
      {showFigures && <RefundFigures owed={owed} />}
      {showFigures && <h4 className="text-ink-secondary pt-1 text-xs font-medium">{P.title}</h4>}
      {owed.payables.length === 0 ? (
        <p className="text-ink-tertiary text-xs">{P.empty}</p>
      ) : (
        <ul className="divide-y divide-(--table-line)">
          {owed.payables.map((payable) => (
            <PayableItem
              key={payable.payableId}
              payable={payable}
              currency={owed.currency}
              actions={allowedPayableActions(payable, owed.credits, can)}
              onRecordChoice={() => setChoosing(payable)}
              onChangeMind={() => setConverting(payable.creditId ?? null)}
            />
          ))}
        </ul>
      )}
      <p className="text-ink-tertiary text-xs">{P.defaultHint}</p>
      <PayableChoiceDialog
        payable={choosing}
        currency={owed.currency}
        onClose={() => setChoosing(null)}
      />
      <CreditConversionDialog creditId={converting} onClose={() => setConverting(null)} />
    </section>
  );
}
