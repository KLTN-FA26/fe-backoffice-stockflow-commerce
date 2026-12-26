"use client";

import { EINVOICE_LABELS } from "@/constants/labels-einvoice";
import { dateCell, refCell, StackText, textCell } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { QueryPanel } from "@/components/shared/QueryPanel";

import { useProviderCalls } from "../queries";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ProviderCall } from "../types";

const L = EINVOICE_LABELS.detail;
const C = EINVOICE_LABELS.callColumns;

const OPERATION: Record<string, string> = {
  SUBMIT: "Gửi phát hành",
  QUERY: "Tra kết quả",
  DOWNLOAD: "Tải tệp",
  NOTICE: "Thông báo sai sót",
};
const OUTCOME: Record<string, string> = {
  ACCEPTED: "Đã nhận",
  DUPLICATE: "Trùng",
  PENDING: "Đang xử lý",
  ISSUED: "Đã phát hành",
  REJECTED: "Từ chối",
  NOT_FOUND: "Không tìm thấy",
  DOWNLOADED: "Đã tải",
  TIMEOUT: "Quá thời gian",
  ERROR: "Lỗi",
  NOT_SUPPORTED: "Không hỗ trợ",
};

const COLUMNS: ColumnDef<ProviderCall>[] = [
  dateCell("at", C.at, (call) => call.calledAt, { withTime: true }),
  textCell("operation", C.operation, (call) => OPERATION[call.operation] ?? call.operation),
  {
    key: "outcome",
    header: C.outcome,
    cell: (call) => (
      <StackText
        main={OUTCOME[call.outcome] ?? call.outcome}
        sub={call.errorCode && <span className="text-danger font-mono">{call.errorCode}</span>}
      />
    ),
  },
  refCell("reference", C.reference, (call) => call.providerReference),
  refCell("transaction", C.transaction, (call) => call.transactionId),
];

/**
 * Nhật ký gọi nhà cung cấp (docs 21 §3 Output, BR-10) — cũ nhất trước. `providerReference` (BO-09) là mã bộ phận hỗ
 * trợ của NCC hỏi trước khi trả lời về một hoá đơn (vd khi rút, WF-05 Q-5).
 */
export function ProviderCallsCard({ id }: { id: string }) {
  const query = useProviderCalls(id);
  const calls = query.data ?? [];
  return (
    <QueryPanel
      title={L.providerCalls}
      count={calls.length || undefined}
      query={query}
      failed={L.providerCallsFailed}
      empty={calls.length === 0 && L.providerCallsEmpty}
    >
      <DataTable
        columns={COLUMNS}
        data={calls}
        rowKey={(call) => `${call.calledAt}-${call.operation}`}
        label={L.providerCalls}
      />
    </QueryPanel>
  );
}
