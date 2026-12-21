"use client";

import { FileText, ShoppingCart } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { useCustomerOrders, useCustomerQuotes } from "@/features/customer/queries";
import {
  RelatedDocumentsTable,
  useRelatedPaging,
} from "@/components/backoffice/RelatedDocumentsTable";

import { ORDER_COLUMNS, QUOTE_COLUMNS, ordersOfCustomer } from "./customer-document-columns";
import { CUSTOMER_DOCUMENTS_COPY as L } from "./documents-copy";

const copyOf = (copy: (typeof L)["quotes"] | (typeof L)["orders"]) => ({
  ...copy,
  retry: L.retry,
  total: L.total,
});

/** Báo giá của khách (UI/UX bo-30): bảng trong tab, phân trang server, lối mở danh sách đã lọc theo khách. */
export function CustomerQuotesTab({ customerId }: { customerId: string }) {
  const paging = useRelatedPaging("quotesPage");
  const query = useCustomerQuotes({ customerId, page: paging.page, size: paging.size });
  return (
    <RelatedDocumentsTable
      query={query}
      columns={QUOTE_COLUMNS}
      rowKey={(row) => row.id}
      copy={copyOf(L.quotes)}
      icon={<FileText className="size-8" />}
      listHref={ADMIN_ROUTES.quotes.byCustomer(customerId)}
      onPageChange={paging.onPageChange}
      onPageSizeChange={paging.onPageSizeChange}
    />
  );
}

export function CustomerOrdersTab({ customerId }: { customerId: string }) {
  const paging = useRelatedPaging("ordersPage");
  const query = useCustomerOrders({ customerId, page: paging.page, size: paging.size });
  return (
    <RelatedDocumentsTable
      query={query}
      columns={ORDER_COLUMNS}
      rowKey={(row) => row.orderId}
      copy={copyOf(L.orders)}
      icon={<ShoppingCart className="size-8" />}
      listHref={ordersOfCustomer(customerId)}
      onPageChange={paging.onPageChange}
      onPageSizeChange={paging.onPageSizeChange}
    />
  );
}
