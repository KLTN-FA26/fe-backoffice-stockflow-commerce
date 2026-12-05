/**
 * Khách của các đơn mock (`CUS-00xx` của mock-data) theo id UUID mà store thanh toán dùng — như BE kèm sẵn mã / tên khách
 * (và hạn mức) trên dòng báo cáo và dòng giao dịch ngân hàng.
 */

import { mockCustomerUuid } from "./mock-routes-orders-store";

/** Hạn mức đã duyệt của vài khách (mock-only); khách khác chưa được cấp hạn mức. */
const CREDIT_LIMITS: Readonly<Record<string, number>> = {
  "CUS-0007": 100_000_000,
  "CUS-0009": 200_000_000,
  "CUS-0012": 150_000_000,
};

export interface PaymentCustomerRef {
  code: string;
  name: string;
  creditLimit: number | null;
}

/** null: không phải khách của đơn mock. */
export async function paymentCustomerRef(customerId: string): Promise<PaymentCustomerRef | null> {
  const { customers } = await import("@/lib/mock-data");
  const found = customers.find((c) => mockCustomerUuid(c.customerId) === customerId);
  return found
    ? {
        code: found.customerId,
        name: found.fullName,
        creditLimit: CREDIT_LIMITS[found.customerId] ?? null,
      }
    : null;
}
