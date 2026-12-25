"use client";

import { CustomerDetail } from "@/features/customer";
import { CustomerHistoryCard } from "@/features/customer-history";
import { QuoteRequestsOfCustomer } from "@/features/design-quote-request";
import { ContractsOfCustomer, OrdersOfCustomer } from "@/features/order";
import { CustomerCreditList, InstallmentsOfCustomer } from "@/features/payment";
import { PricingRequestsOfCustomer } from "@/features/pricing-request";

import type { ComponentProps } from "react";

/**
 * Chỗ ghép trang khách với các danh sách của feature khác lọc theo khách đó: `features/customer` không import feature
 * khác (feature-architecture), nên trang truyền chúng qua khe — đơn, hợp đồng, yêu cầu báo giá / xin giá (HOP-DONG-API-B
 * §B5), đợt còn nợ, khoản trừ (P8, docs 15 §5.6, BR-36), lịch sử bán (B3.2).
 */
const SLOTS: ComponentProps<typeof CustomerDetail>["slots"] = {
  orders: (customerId) => <OrdersOfCustomer customerId={customerId} />,
  contracts: (customerId) => <ContractsOfCustomer customerId={customerId} />,
  quoteRequests: (customerId) => <QuoteRequestsOfCustomer customerId={customerId} />,
  pricingRequests: (customerId) => <PricingRequestsOfCustomer customerId={customerId} />,
  installments: (customerId) => <InstallmentsOfCustomer customerId={customerId} />,
  credits: (customerId) => <CustomerCreditList customerId={customerId} />,
  salesHistory: (customerId) => <CustomerHistoryCard customerId={customerId} />,
};

export function CustomerDetailWithCredits({ id }: { id: string }) {
  return <CustomerDetail id={id} slots={SLOTS} />;
}
