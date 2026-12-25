"use client";

import { useRouter } from "next/navigation";

import { EINVOICE_ROUTES } from "@/constants/einvoice";
import { EINVOICE_LABELS } from "@/constants/labels-einvoice";
import { DataTable } from "@/components/shared/DataTable";
import { QueryPanel } from "@/components/shared/QueryPanel";

import { useCorrections } from "../queries";

import { EINVOICE_COLUMNS } from "./einvoice-columns";

import type { EInvoiceColumn } from "./einvoice-columns";

const L = EINVOICE_LABELS.detail;
/** Cột của danh sách hoá đơn, bỏ những cột giống nhau ở mọi dòng (đơn, bên mua) và hạn phát hành. */
const SHOWN: readonly EInvoiceColumn[] = ["reference", "status", "type", "issueDate", "grandTotal"];
const COLUMNS = EINVOICE_COLUMNS.filter((column) => SHOWN.some((key) => key === column.key));

/**
 * Hoá đơn điều chỉnh / thay thế của một hoá đơn gốc, cả bản đã huỷ, cũ nhất trước (docs 21 §4.4). Hầu hết hoá đơn không có bản
 * nào: đang tải hay không có thì không vẽ khối, chỉ lần tải hỏng mới phải nói (các nút lập điều chỉnh, thay thế chờ câu trả
 * lời này).
 */
export function CorrectionsCard({ id }: { id: string }) {
  const router = useRouter();
  const query = useCorrections(id);
  const rows = query.data ?? [];
  if (query.isPending || (!query.isError && rows.length === 0)) return null;
  return (
    <QueryPanel
      title={L.corrections}
      count={query.isError ? undefined : rows.length}
      query={query}
      failed={L.correctionsFailed}
      empty={false}
    >
      <DataTable
        columns={COLUMNS}
        data={rows}
        rowKey={(row) => row.id}
        onRowClick={(row) => router.push(EINVOICE_ROUTES.detail(row.id))}
        label={L.corrections}
      />
    </QueryPanel>
  );
}
