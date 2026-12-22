"use client";

import { CustomerDetail } from "@/features/customer";
import { CustomerHistoryCard } from "@/features/customer-history";
import { QuoteRequestsOfCustomer } from "@/features/design-quote-request";
import { ContractsOfCustomer } from "@/features/order";
import { CustomerCreditList } from "@/features/payment";
import { PricingRequestsOfCustomer } from "@/features/pricing-request";

/**
 * Chỗ ghép trang hồ sơ khách với tab "Khoản trừ" (P8, docs 15 §5.6, BR-36): `features/customer` không import
 * `features/payment` (feature-architecture), nên trang truyền danh sách khoản trừ qua khe; tab "Lịch sử bán" (B3.2,
 * `features/customer-history`) và các bảng chứng từ của khách ở feature khác (HOP-DONG-API-B §B5: yêu cầu báo giá, yêu cầu
 * xin giá, hợp đồng) cũng qua khe.
 */
export function CustomerDetailWithCredits({ id }: { id: string }) {
  return (
    <CustomerDetail
      id={id}
      creditsSlot={(customerId) => <CustomerCreditList customerId={customerId} />}
      salesHistorySlot={(customerId) => <CustomerHistoryCard customerId={customerId} />}
      relatedSlots={{
        quoteRequests: (customerId) => <QuoteRequestsOfCustomer customerId={customerId} />,
        pricingRequests: (customerId) => <PricingRequestsOfCustomer customerId={customerId} />,
        contracts: (customerId) => <ContractsOfCustomer customerId={customerId} />,
      }}
    />
  );
}
