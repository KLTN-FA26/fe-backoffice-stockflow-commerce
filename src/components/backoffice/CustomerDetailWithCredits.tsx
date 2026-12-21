"use client";

import { CustomerDetail } from "@/features/customer";
import { CustomerHistoryCard } from "@/features/customer-history";
import { CustomerCreditList } from "@/features/payment";

/**
 * Chỗ ghép trang hồ sơ khách với tab "Khoản trừ" (P8, docs 15 §5.6, BR-36): `features/customer` không import
 * `features/payment` (feature-architecture), nên trang truyền danh sách khoản trừ qua khe; tab "Lịch sử bán" (B3.2,
 * `features/customer-history`) cũng qua khe.
 */
export function CustomerDetailWithCredits({ id }: { id: string }) {
  return (
    <CustomerDetail
      id={id}
      creditsSlot={(customerId) => <CustomerCreditList customerId={customerId} />}
      salesHistorySlot={(customerId) => <CustomerHistoryCard customerId={customerId} />}
    />
  );
}
