/**
 * Trạm kiểm thùng — mutations + invalidation map (api-conventions §2.3).
 *
 * - Câu trả lời dạng phiên (start / dán nhãn / in lại / loại thùng) được ghi thẳng vào cache phiên: không chờ
 *   tải lại. In bộ mẫu in / in nhãn trả PDF nên làm mới phiên (`printSet`, `labelPrintedAt`).
 * - Thùng đầu tiên được dán nhãn khoá đơn (docs 08 BR-04: không huỷ, không đổi địa chỉ giao) → dán nhãn làm mới cả
 *   đơn. Loại thùng đưa thùng vào hàng chờ cất lại (docs 08 §4.2 bước 4) → làm mới hàng đợi trả về kệ.
 * - Lỗi "phiên đã đổi ở nơi khác" (`isStaleCartonCheckError`) → tải lại phiên, hàng chờ, task và đơn ở MỌI mutation.
 * - Hoàn tất KHÔNG có `successMessage` cố định: toast chọn theo kết quả (đủ thùng / giao một phần); `paymentDue` chỉ
 *   là cảnh báo, hoàn tất vẫn thành công (docs 08 §4.4 bước 9, BR-11). Kiểm thùng không trừ tồn (BR-10).
 */

import { useQueryClient } from "@tanstack/react-query";

import {
  ADMIN_ROUTES,
  LOAD_PLAN_PERMISSIONS,
  PACK_STATUS,
  TOAST_MESSAGES,
  WF04_NEXT_STEP_LABELS,
} from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { createMutation } from "@/lib/api/query-factory";
import { toast } from "@/components/shared/Toast";

import {
  completeCartonCheck,
  getPackingSheet,
  getScanPreview,
  handOverCartonCheck,
  labelCartons,
  printCartonSet,
  printShippingLabels,
  removeCarton,
  reprintCartonLabel,
  startCartonCheck,
} from "./carton-check-api";
import { isStaleCartonCheckError } from "./carton-check-errors";
import { cartonCheckKeys } from "./carton-check-queries";
import { clearCompletionRequestId } from "./carton-check-request-id";
import { TASK_AND_ORDER_KEYS } from "./mutations";
import { putBackKeys } from "./queries";

import type {
  CartonCheckSession,
  CartonRemovalInput,
  CartonReprintInput,
  CartonSelectionInput,
  CompleteCartonCheckInput,
  ScanPreview,
  ScanPreviewInput,
  ShippingLabelsPdf,
} from "./carton-check-types";
import type { FulfillmentTask } from "./types";

const TOAST = TOAST_MESSAGES.cartonCheck;

/** Bọc hook mutation: lỗi do phiên đã cũ → tải lại; kết quả là phiên → ghi vào cache phiên. */
function withCartonCheck<TInput, TResult>(
  useBase: ReturnType<typeof createMutation<TInput, TResult>>,
  toSession?: (result: TResult) => CartonCheckSession | undefined,
) {
  return function useWithCartonCheck(options?: Parameters<typeof useBase>[0]) {
    const queryClient = useQueryClient();
    return useBase({
      ...options,
      onSuccess: (...args) => {
        const session = toSession?.(args[0]);
        if (session) queryClient.setQueryData(cartonCheckKeys.session(session.taskId), session);
        options?.onSuccess?.(...args);
      },
      onError: (...args) => {
        if (isStaleCartonCheckError(args[0])) {
          for (const queryKey of TASK_AND_ORDER_KEYS) {
            void queryClient.invalidateQueries({ queryKey });
          }
        }
        options?.onError?.(...args);
      },
    });
  };
}

const asSession = (session: CartonCheckSession) => session;

export const useStartCartonCheck = withCartonCheck(
  createMutation<string, CartonCheckSession>(startCartonCheck, {
    invalidate: [cartonCheckKeys.queues()],
    successMessage: TOAST.started,
    showErrorToast: false,
  }),
  asSession,
);

export const useHandOverCartonCheck = withCartonCheck(
  createMutation<{ taskId: string; assignedUserId: string }, CartonCheckSession>(
    handOverCartonCheck,
    {
      invalidate: [cartonCheckKeys.queues()],
      successMessage: TOAST.handedOver,
      showErrorToast: false,
    },
  ),
  asSession,
);

/** Phát nhãn (mục 6): không toast — hộp in PDF mở ngay sau đó là phản hồi. */
export const useLabelCartons = withCartonCheck(
  createMutation<CartonSelectionInput, CartonCheckSession>(labelCartons, {
    // Lần phát nhãn đầu khoá đơn (BR-04) → màn đơn thấy đơn không huỷ được nữa
    invalidate: [cartonCheckKeys.queues(), ...TASK_AND_ORDER_KEYS],
    showErrorToast: false,
  }),
  asSession,
);

export const useReprintCartonLabel = withCartonCheck(
  createMutation<CartonReprintInput, CartonCheckSession>(reprintCartonLabel, {
    invalidate: [cartonCheckKeys.sessions()],
    successMessage: TOAST.reprinted,
    showErrorToast: false,
  }),
  asSession,
);

export const useRemoveCarton = withCartonCheck(
  createMutation<CartonRemovalInput, CartonCheckSession>(removeCarton, {
    // Thùng bị loại vào hàng chờ cất lại → làm mới hàng đợi trả về kệ
    invalidate: [cartonCheckKeys.queues(), putBackKeys.all],
    successMessage: TOAST.removed,
    showErrorToast: false,
  }),
  asSession,
);

/**
 * In nhãn: BE-1 (04/12/2026) ghi lần in trên từng thùng (hết "Cần in lại nhãn"), nhưng câu trả lời là PDF → làm mới phiên.
 * Không toast.
 */
export const usePrintShippingLabels = withCartonCheck(
  createMutation<CartonSelectionInput, ShippingLabelsPdf>(printShippingLabels, {
    invalidate: [cartonCheckKeys.sessions()],
    showErrorToast: false,
  }),
);

/**
 * "In bộ mẫu in": BE phát nhãn còn thiếu rồi ghi lần in (người, lúc, số nhãn) → làm mới phiên (`printSet`, `labelPrintedAt`,
 * `needsReprint`) và hàng chờ; lần phát nhãn đầu khoá đơn (BR-04) nên làm mới cả đơn. Không toast: hộp xem trước PDF là phản hồi.
 */
export const usePrintCartonSet = withCartonCheck(
  createMutation<string, ShippingLabelsPdf>(printCartonSet, {
    invalidate: [cartonCheckKeys.queues(), cartonCheckKeys.sessions(), ...TASK_AND_ORDER_KEYS],
    showErrorToast: false,
  }),
);

/** "Thử quét": chỉ đọc, BE không ghi gì nên không invalidate, không toast. */
export const useScanPreview = withCartonCheck(
  createMutation<ScanPreviewInput, ScanPreview>((input) => getScanPreview(input), {
    showErrorToast: false,
  }),
);

/** Chỉ tạo file PDF phiếu cả phiên — BE không đổi gì. */
export const usePrintPackingSheet = withCartonCheck(
  createMutation<string, ShippingLabelsPdf>(getPackingSheet, { showErrorToast: false }),
);

const useCompleteCartonCheckBase = withCartonCheck(
  createMutation<CompleteCartonCheckInput, FulfillmentTask>(completeCartonCheck, {
    invalidate: [...TASK_AND_ORDER_KEYS],
    showErrorToast: false,
    onSuccess: (task, input) => {
      // Shipment đã tạo → lần hoàn tất tiếp theo phải có requestId mới (xem `carton-check-request-id.ts`)
      if (task.shipmentId) clearCompletionRequestId(input.taskId);
    },
  }),
);

/**
 * Hoàn tất kiểm thùng: toast chọn theo kết quả (giao một phần / xong cả đơn) kèm nút "Lập kế hoạch xếp xe →" tới màn lập
 * kế hoạch với lô vừa tạo đã chọn sẵn (docs 08 §4.4 bước 10 → 09 §4.2 bước 1). Người không lập được kế hoạch chỉ thấy toast.
 */
export function useCompleteCartonCheck(options?: Parameters<typeof useCompleteCartonCheckBase>[0]) {
  const can = usePermissionChecker();
  return useCompleteCartonCheckBase({
    ...options,
    onSuccess: (task, input, ...rest) => {
      toast.success(
        task.packStatus === PACK_STATUS.COMPLETED ? TOAST.packed : TOAST.shippedPartial,
        undefined,
        {
          id: `carton-check-done:${input.taskId}`,
          action:
            task.shipmentId && can(LOAD_PLAN_PERMISSIONS.create)
              ? {
                  label: WF04_NEXT_STEP_LABELS.afterCartonCheck,
                  href: task.warehouseId
                    ? ADMIN_ROUTES.loadPlans.createFor(task.warehouseId, task.shipmentId)
                    : ADMIN_ROUTES.loadPlans.create,
                }
              : undefined,
        },
      );
      options?.onSuccess?.(task, input, ...rest);
    },
  });
}
