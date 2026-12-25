"use client";

import { useState } from "react";
import { ListChecks, Undo2 } from "lucide-react";

import { CUSTOMER_CREDIT_LABELS as L } from "@/constants/labels-payment-credit";
import { CUSTOMER_MONEY_PERMISSIONS, PAYMENT_LIMITS } from "@/constants/payment";
import { useCan, usePermissionChecker } from "@/lib/auth/components/Can";
import { formatMoney } from "@/lib/format";
import { DataTable } from "@/components/shared/DataTable";
import { QueryPanel } from "@/components/shared/QueryPanel";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";

import { allowedCreditActions } from "../../credit-lifecycle";
import { useCustomerCreditTotals, useCustomerCredits } from "../../credit-queries";

import { creditColumns } from "./credit-columns";
import { CreditConversionDialog } from "./CreditConversionDialog";
import { CreditUsesDialog } from "./CreditUsesDialog";

import type { CustomerCredit } from "../../types";

const PAGE_SIZES = [10, 20, 50];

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
    <>
      <QueryPanel
        title={L.title}
        count={query.data && total}
        // How a credit is spent matters once there is one: an empty block stays one line.
        description={
          rows.length > 0 && (
            <>
              {totals.data &&
                `${L.summary(totals.data.openCount, formatMoney(totals.data.remaining, totals.data.currency))}. `}
              {L.summaryHint}
            </>
          )
        }
        query={query}
        failed={L.failed}
        empty={total === 0 && L.empty}
      >
        <DataTable
          label={L.title}
          columns={columns}
          data={rows}
          rowKey={(credit) => credit.creditId}
          pageSize={PAGE_SIZES[0]}
          pageSizeOptions={PAGE_SIZES}
          caption={rows.length < total ? L.caption(rows.length, total) : undefined}
        />
      </QueryPanel>
      <CreditUsesDialog credit={uses} onClose={() => setUses(null)} />
      <CreditConversionDialog creditId={converting} onClose={() => setConverting(null)} />
    </>
  );
}
