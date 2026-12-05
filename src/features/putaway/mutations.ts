/**
 * Cất hàng — mutation + invalidation map (api-conventions §2.3).
 *
 * - Nhiệm vụ đổi sang DONE, bin gợi ý của thùng khác đổi theo chỗ vừa chiếm → `putawayKeys.all`.
 * - BE ghi tồn khả dụng cùng transaction (docs 05 BR-12) → tồn kho (`SHARED_QUERY_ROOTS.inventoryStock`).
 * - Thùng cuối của phiếu được cất → phiếu nhập In Putaway → Closed (docs 05 §4.4 bước 9).
 * - Lỗi gắn về ô / banner trên màn (`putawayConfirmError`); thành công thì toast.
 */

import { PUTAWAY_QUERY_KEYS, TOAST_MESSAGES } from "@/constants";
import { createMutation } from "@/lib/api/query-factory";
import { usePermissionChecker } from "@/lib/auth";
import { toast } from "@/components/shared/Toast";

import { confirmPutaway, printLpnList } from "./api";
import { receiptOfTaskAction, putawayToastId } from "./next-step";
import { putawayKeys } from "./queries";

import type { ConfirmPutawayInput, PutawayTask } from "./types";

/** In phiếu cất hàng — không đổi dữ liệu BE nên không invalidate; lỗi hiện trong hộp in (`lpnListErrorMessage`). */
export const usePrintLpnList = createMutation<readonly string[], { blob: Blob; fileName: string }>(
  printLpnList,
  { showErrorToast: false },
);

const useConfirmPutawayBase = createMutation<ConfirmPutawayInput, PutawayTask>(confirmPutaway, {
  invalidate: [putawayKeys.all, [PUTAWAY_QUERY_KEYS.stock], [PUTAWAY_QUERY_KEYS.receipts]],
  showErrorToast: false,
});

/**
 * Cất một thùng. Toast thành công có nút "Xem phiếu nhận →" khi thùng thuộc một phiếu và người dùng xem được phiếu
 * (`receiptOfTaskAction`); đường dẫn dựng ngay lúc này nên nút còn dùng được khi người dùng đã sang thùng kế tiếp.
 */
export function useConfirmPutaway(options?: Parameters<typeof useConfirmPutawayBase>[0]) {
  const can = usePermissionChecker();
  return useConfirmPutawayBase({
    ...options,
    onSuccess: (task, input, ...rest) => {
      toast.success(
        TOAST_MESSAGES.putaway.confirmed(
          task.lpn ?? input.values.lpn,
          task.targetLocationCode ?? input.values.locationCode,
        ),
        undefined,
        { id: putawayToastId(task), action: receiptOfTaskAction(task, can) },
      );
      options?.onSuccess?.(task, input, ...rest);
    },
  });
}
