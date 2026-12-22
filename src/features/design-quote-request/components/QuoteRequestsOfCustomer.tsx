"use client";

import { useState } from "react";
import { Eye, FolderKanban } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { CUSTOMER_RELATED_LABELS as L } from "@/constants/labels-customer-related";
import {
  RelatedDocumentsTable,
  useRelatedPaging,
} from "@/components/backoffice/RelatedDocumentsTable";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import { useCloseProjectQuoteRequest } from "../mutations";
import { useProjectQuoteRequests } from "../queries";
import { projectQuoteRequestColumns } from "./quote-request-columns";

import type { ProjectQuoteRequest } from "../types";

const COPY = L.quoteRequests;
/** Chỉ đọc trên trang khách: bỏ cột khách (trùng) và cột thao tác đóng yêu cầu — thay bằng "Xem chi tiết". */
const HIDDEN = new Set(["customer", "actions"]);

/**
 * Yêu cầu báo giá theo dự án của một khách (HOP-DONG-API-B §B5, `GET /design-project-quote-requests?customerId=`) cho tab
 * trên trang khách: cột của hộp yêu cầu, mọi trạng thái, mới nhất trước; dòng mở trang chi tiết yêu cầu.
 */
export function QuoteRequestsOfCustomer({ customerId }: { customerId: string }) {
  // Mốc "Đã chờ …" chốt lúc mở tab, như hộp yêu cầu
  const [now] = useState(() => new Date());
  const paging = useRelatedPaging("quoteRequestsPage");
  const query = useProjectQuoteRequests({ customerId, page: paging.page, size: paging.size });
  // Cột của hộp yêu cầu nhận hàm đóng; trên tab này cột thao tác đã bỏ nên không bao giờ gọi
  const close = useCloseProjectQuoteRequest();
  const detailHref = (row: ProjectQuoteRequest) =>
    ADMIN_ROUTES.designProjectQuoteRequests.detail(row.id, row.customerId);
  const columns = [
    ...projectQuoteRequestColumns(close, detailHref, now).filter(
      (column) => !HIDDEN.has(column.key),
    ),
    rowActionsColumn<ProjectQuoteRequest>((row) => ({
      label: COPY.actionsOf(row.projectName),
      actions: [{ label: COPY.view, icon: Eye, href: detailHref(row) }],
    })),
  ];
  return (
    <RelatedDocumentsTable
      query={query}
      columns={columns}
      rowKey={(row) => row.id}
      copy={COPY}
      icon={<FolderKanban className="size-8" />}
      listHref={`${ADMIN_ROUTES.designProjectQuoteRequests.list}?customerId=${encodeURIComponent(customerId)}`}
      onPageChange={paging.onPageChange}
      onPageSizeChange={paging.onPageSizeChange}
    />
  );
}
