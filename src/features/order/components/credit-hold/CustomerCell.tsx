"use client";

import { ADMIN_ROUTES } from "@/constants";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { CELL } from "@/components/shared/column-helpers";

import { CreditLimitLink } from "./CreditLimitLink";

import type { CreditHold } from "../../types";

/** Ô khách của hàng đợi công nợ: tên, mã và lối tắt sửa hạn mức (AUTH-6, chỉ người duyệt công nợ thấy). */
export function CustomerCell({ row }: { row: CreditHold }) {
  const { customerId, customerName, customerCode, recipientName } = row.order;
  return (
    // Two links under each other need 24 px between them to be hit apart
    <div className="flex flex-col items-start gap-1.5">
      <CustomerName
        id={customerId}
        name={customerName || recipientName}
        code={customerCode}
        className={`${CELL.name} line-clamp-2`}
      />
      {customerCode && (
        <span className="text-ink-tertiary max-w-40 truncate font-[family-name:var(--font-mono)] text-xs">
          {customerCode}
        </span>
      )}
      <CreditLimitLink customerId={customerId} returnTo={ADMIN_ROUTES.orders.creditHolds} />
    </div>
  );
}
