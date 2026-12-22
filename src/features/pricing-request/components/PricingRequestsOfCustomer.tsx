"use client";

import { CalendarClock } from "lucide-react";

import { ADMIN_ROUTES, COST_SHEET_PERMISSIONS } from "@/constants";
import { COSTING_OPEN_STATUS } from "@/constants/labels-cost-pricing";
import { CUSTOMER_RELATED_LABELS } from "@/constants/labels-customer-related";
import { usePermissionChecker } from "@/lib/auth";
import {
  RelatedDocumentsTable,
  useRelatedPaging,
} from "@/components/backoffice/RelatedDocumentsTable";

import { usePricingRequests } from "../queries";
import { buildPricingRequestColumns } from "./list/columns";

import type { PricingRequestRow } from "../types";

/**
 * Yêu cầu xin giá của một khách (HOP-DONG-API-B §B5, `GET /pricing-requests?customerId=`) cho tab trên trang khách: cột
 * của danh sách yêu cầu (bỏ cột khách), chỉ đọc; dòng mở cùng màn danh sách mở (yêu cầu chờ giá vốn mở màn nhập giá vốn
 * cho người nhập giá).
 */
export function PricingRequestsOfCustomer({ customerId }: { customerId: string }) {
  const can = usePermissionChecker();
  const paging = useRelatedPaging("pricingRequestsPage");
  const query = usePricingRequests({ customerId, page: paging.page, size: paging.size });
  const entersCosts = can(COST_SHEET_PERMISSIONS.create);
  const hrefOf = (row: PricingRequestRow) =>
    entersCosts && row.status === COSTING_OPEN_STATUS
      ? ADMIN_ROUTES.pricingRequests.costs(row.id)
      : ADMIN_ROUTES.pricingRequests.detail(row.id);
  return (
    <RelatedDocumentsTable
      query={query}
      columns={buildPricingRequestColumns(hrefOf).filter((column) => column.key !== "customer")}
      rowKey={(row) => row.id}
      copy={CUSTOMER_RELATED_LABELS.pricingRequests}
      icon={<CalendarClock className="size-8" />}
      onPageChange={paging.onPageChange}
      onPageSizeChange={paging.onPageSizeChange}
    />
  );
}
