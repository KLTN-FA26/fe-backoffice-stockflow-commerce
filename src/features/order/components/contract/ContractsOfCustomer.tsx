"use client";

import { FileSignature } from "lucide-react";

import { CUSTOMER_RELATED_LABELS } from "@/constants/labels-customer-related";
import { usePermissionChecker } from "@/lib/auth";
import {
  RelatedDocumentsTable,
  useRelatedPaging,
} from "@/components/backoffice/RelatedDocumentsTable";

import { useContractList } from "../../sales-contract-esign-queries";
import { contractListColumns } from "./contract-list-columns";

/**
 * Hợp đồng của một khách (HOP-DONG-API-B §B5, `GET /sales-contracts?customerId=`) cho tab trên trang khách: cột của danh
 * sách hợp đồng (bỏ cột khách), chỉ đọc — số hợp đồng và "⋯" mở tab Hợp đồng của đơn. Endpoint chưa có (404) đọc như rỗng.
 */
export function ContractsOfCustomer({ customerId }: { customerId: string }) {
  const can = usePermissionChecker();
  const paging = useRelatedPaging("contractsPage");
  const query = useContractList({ customerId, page: paging.page, size: paging.size });
  return (
    <RelatedDocumentsTable
      query={query}
      columns={contractListColumns(can, { ofCustomer: true })}
      rowKey={(row) => row.contractId ?? row.orderId ?? ""}
      copy={CUSTOMER_RELATED_LABELS.contracts}
      icon={<FileSignature className="size-8" />}
      onPageChange={paging.onPageChange}
      onPageSizeChange={paging.onPageSizeChange}
    />
  );
}
