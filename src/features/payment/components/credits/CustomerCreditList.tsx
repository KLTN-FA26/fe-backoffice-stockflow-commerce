"use client";

import { useState } from "react";
import { ListChecks, Undo2 } from "lucide-react";

import { CUSTOMER_CREDIT_LABELS as L } from "@/constants/labels-payment-credit";
import { CUSTOMER_MONEY_PERMISSIONS, PAYMENT_LIMITS } from "@/constants/payment";
import { useCan, usePermissionChecker } from "@/lib/auth/components/Can";
import { formatMoney } from "@/lib/format";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { Button } from "@/components/ui/button";

import { allowedCreditActions } from "../../credit-lifecycle";
import { useCustomerCreditTotals, useCustomerCredits } from "../../credit-queries";

import { creditColumns } from "./credit-columns";
import { CreditConversionDialog } from "./CreditConversionDialog";
import { CreditUsesDialog } from "./CreditUsesDialog";

import type { CustomerCredit } from "../../types";

const EMPTY_CLASS = "rounded-none border-0 bg-transparent whitespace-normal";

/**
 * Khoản trừ của một khách trên hồ sơ khách (BR-36, docs 15 §5.6, TT-12, TT-15): tổng còn lại, từng khoản (đơn nguồn,
 * nguồn, đã dùng, đã chuyển hoàn, còn lại), các lần dùng, và "khách đổi ý" (Sale). BE không lọc / sắp xếp thêm — tải một
 * trang tối đa 200 khoản mới thay đổi nhất, caption nói rõ khi còn nữa. Cần `payment-refunds:READ` (UI-only, BE kiểm lại).
 */
export function CustomerCreditList({ customerId }: { customerId: string }) {
  const canRead = useCan(CUSTOMER_MONEY_PERMISSIONS.read);
  const can = usePermissionChecker();
  const totals = useCustomerCreditTotals(customerId, canRead);
  const query = useCustomerCredits(
    { customerId, page: 0, size: PAYMENT_LIMITS.pageSizeMax },
    { enabled: canRead },
  );
  const [uses, setUses] = useState<CustomerCredit | null>(null);
  const [converting, setConverting] = useState<string | null>(null);
  if (!canRead) return null;
  const columns = creditColumns((credit) => (
    <RowActionsMenu
      label={L.rowActions(credit.code)}
      actions={[
        { label: L.viewUses, icon: ListChecks, onSelect: () => setUses(credit) },
        ...(allowedCreditActions(credit, can).includes("convertToRefund")
          ? [
              {
                label: L.conversion.title,
                icon: Undo2,
                onSelect: () => setConverting(credit.creditId),
              },
            ]
          : []),
      ]}
    />
  ));
  const rows = query.data?.items ?? [];
  const total = query.data?.totalElements ?? rows.length;
  return (
    <section aria-label={L.title} className="space-y-3">
      <div className="text-[0.8125rem]">
        {totals.data && (
          <p className="text-ink-primary font-medium">
            {L.summary(
              totals.data.openCount,
              formatMoney(totals.data.remaining, totals.data.currency),
            )}
          </p>
        )}
        <p className="text-ink-tertiary text-xs">{L.summaryHint}</p>
      </div>
      {query.isError ? (
        <div className="flex items-center gap-3 text-[0.8125rem]">
          <span className="text-ink-secondary">{L.failed}</span>
          <Button type="button" size="sm" variant="outline" onClick={() => void query.refetch()}>
            {L.retry}
          </Button>
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={rows}
          rowKey={(credit) => credit.creditId}
          pageSize={20}
          caption={query.data ? L.caption(rows.length, total) : undefined}
          emptyState={
            query.isPending ? null : (
              <EmptyState
                className={EMPTY_CLASS}
                title={L.empty}
                description={L.emptyDescription}
              />
            )
          }
        />
      )}
      <CreditUsesDialog credit={uses} onClose={() => setUses(null)} />
      <CreditConversionDialog creditId={converting} onClose={() => setConverting(null)} />
    </section>
  );
}
