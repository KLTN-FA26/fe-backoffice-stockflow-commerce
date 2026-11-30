import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { RECEIPT_TYPE_API } from "@/constants";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

import type { ReceiptTypeApi } from "@/constants";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const SEARCH_DEBOUNCE_MS = 300;

/**
 * Lọc màn Nhận hàng — mọi khoá trên URL (nuqs, state-persistence): ô tìm chính `q` (BE `search` = số phiếu), lọc header
 * cột Loại phiếu `type` (BE `receiptType`, chọn một) và Ngày nhận `from` / `to` (BE `receivedFrom` / `receivedTo`). Đổi
 * lọc thì về trang 1 (`onChange`). Ngày sai định dạng trên URL không gửi BE.
 */
export function useReceivingFilters(onChange: () => void) {
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const [type, setType] = useQueryState("type", parseAsStringLiteral(RECEIPT_TYPE_API));
  const [from, setFrom] = useQueryState("from", parseAsString.withDefault(""));
  const [to, setTo] = useQueryState("to", parseAsString.withDefault(""));
  const debouncedQ = useDebouncedValue(q, SEARCH_DEBOUNCE_MS);
  const receivedFrom = ISO_DAY.test(from) ? from : "";
  const receivedTo = ISO_DAY.test(to) ? to : "";
  const change = (apply: () => unknown) => {
    void apply();
    onChange();
  };
  return {
    q,
    type,
    from,
    to,
    params: {
      search: debouncedQ || undefined,
      receiptType: type ?? undefined,
      receivedFrom: receivedFrom || undefined,
      receivedTo: receivedTo || undefined,
    },
    hasFilters: q.trim() !== "" || type !== null || !!from || !!to,
    setQ: (value: string) => change(() => setQ(value || null)),
    setType: (value: ReceiptTypeApi | null) => change(() => setType(value)),
    setRange: (range: { from: string; to: string }) =>
      change(() => Promise.all([setFrom(range.from || null), setTo(range.to || null)])),
    reset: () => change(() => Promise.all([setQ(null), setType(null), setFrom(null), setTo(null)])),
  };
}

export type ReceivingFilters = ReturnType<typeof useReceivingFilters>;
