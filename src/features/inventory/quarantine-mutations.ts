import { useMutation, useQueryClient } from "@tanstack/react-query";

import { INVENTORY_QUERY_KEYS } from "@/constants/inventory";
import { PUTAWAY_QUERY_KEYS } from "@/constants/putaway";

import { quarantineCarton, releaseCarton } from "./quarantine-api";
import { cartonKeys } from "./quarantine-queries";

import type { QuarantineInput } from "./quarantine-types";

// Quarantine and release change a carton's place and stock status, never its quantity (docs 20 §4.8): the carton
// and the stock browsing roots refresh; the approver's queue does not.
function useCartonInvalidation() {
  const client = useQueryClient();
  return async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: cartonKeys.all }),
      client.invalidateQueries({ queryKey: [INVENTORY_QUERY_KEYS.stock] }),
      // Gỡ cách ly mở nhiệm vụ cất (docs 05 §4.4): danh sách cất hàng phải thấy thùng vừa gỡ
      client.invalidateQueries({ queryKey: [PUTAWAY_QUERY_KEYS.all] }),
    ]);
  };
}

export function useQuarantineCarton(lpn: string) {
  const onSuccess = useCartonInvalidation();
  return useMutation({
    mutationFn: (input: QuarantineInput) => quarantineCarton(lpn, input),
    onSuccess,
  });
}

/** `returnReceiptId` (WF-05): gỡ trong lúc xử lý một phiếu hoàn — BE kiểm thùng đúng phiếu (backend phải re-check). */
export function useReleaseCarton(lpn: string, returnReceiptId?: string | null) {
  const onSuccess = useCartonInvalidation();
  return useMutation({ mutationFn: () => releaseCarton(lpn, returnReceiptId), onSuccess });
}
