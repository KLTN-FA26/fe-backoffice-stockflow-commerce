"use client";

import { BANK_TRANSACTION_LABELS } from "@/constants/bank-transaction";
import { CollapsibleRow } from "@/components/shared/MoreToggle";

import { useBankRaw } from "../queries";

import { MONO } from "./primitives";

const L = BANK_TRANSACTION_LABELS.raw;

/** Chỉ dựng (và chỉ gọi `GET …/raw`) khi mục đã mở. */
function RawJson({ id }: { id: string }) {
  const query = useBankRaw(id, true);
  if (query.isError)
    return (
      <p className="text-ink-secondary text-[0.8125rem]">
        {L.error}{" "}
        <button
          type="button"
          className="text-accent-text hover:underline"
          onClick={() => void query.refetch()}
        >
          {L.retry}
        </button>
      </p>
    );
  if (query.isPending) return <p className="text-ink-tertiary text-[0.8125rem]">{L.loading}</p>;
  return (
    <pre
      className={`${MONO} border-border-default bg-bg-subtle max-h-80 overflow-auto rounded-[var(--r-sm)] border p-3 text-xs break-all whitespace-pre-wrap`}
    >
      {JSON.stringify(query.data, null, 2)}
    </pre>
  );
}

/** "Dữ liệu gốc" (K2): JSON SePay gửi, thu gọn mặc định — tra soát khi cần, không tải khi không mở. */
export function BankRaw({ id }: { id: string }) {
  return (
    <CollapsibleRow title={L.title}>
      <RawJson id={id} />
    </CollapsibleRow>
  );
}
