"use client";

import { FileText } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { useCustomerQuotes } from "@/features/customer/queries";
import {
  RelatedDocumentsTable,
  useRelatedPaging,
} from "@/components/backoffice/RelatedDocumentsTable";

import { QUOTE_COLUMNS } from "./customer-quote-columns";
import { CUSTOMER_DOCUMENTS_COPY as L } from "./documents-copy";

const COPY = { ...L.quotes, retry: L.retry, total: L.total };

/** Báo giá của khách (UI/UX bo-30): bảng trong tab, phân trang server, lối mở danh sách đã lọc theo khách. */
export function CustomerQuotesTab({ customerId }: { customerId: string }) {
  const paging = useRelatedPaging("quotesPage");
  const query = useCustomerQuotes({ customerId, page: paging.page, size: paging.size });
  return (
    <RelatedDocumentsTable
      query={query}
      columns={QUOTE_COLUMNS}
      rowKey={(row) => row.id}
      copy={COPY}
      icon={<FileText className="size-8" />}
      listHref={ADMIN_ROUTES.quotes.byCustomer(customerId)}
      onPageChange={paging.onPageChange}
      onPageSizeChange={paging.onPageSizeChange}
    />
  );
}
