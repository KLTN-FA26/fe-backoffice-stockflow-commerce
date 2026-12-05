/**
 * Shipping — mutations chuyến xe + invalidation map (api-conventions §2.3).
 *
 * - Mọi thao tác trả chuyến mới nhất → ghi thẳng vào cache chi tiết (màn quét không nháy lại), chỉ
 *   invalidate danh sách (tiến độ) và lô giao (trạng thái / chuyến của lô đổi).
 * - Bàn giao: lô HANDED_OVER ở xe cuối chở nó, đơn chuyển SHIPPED / PARTIALLY_FULFILLED (docs 09 BR-03) → invalidate
 *   lô giao, đơn và kế hoạch xếp xe.
 * - Lỗi trạng thái cũ (`isStaleLoadError`) → tải lại chuyến và lô ở MỌI mutation.
 */

import { useQueryClient } from "@tanstack/react-query";

import {
  ADMIN_ROUTES,
  ROW_HIGHLIGHT_PARAM,
  SHIPMENT_PERMISSIONS,
  TOAST_MESSAGES,
  WF04_NEXT_STEP_LABELS,
} from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { createMutation } from "@/lib/api/query-factory";
import { toast } from "@/components/shared/Toast";

import { handoverLoad } from "./api";
import { isStaleLoadError, shippingErrorMessage } from "./errors";
import { loadKeys, manifestKey, shipmentKeys } from "./queries";

import type { HandoverLoadInput, Load } from "./types";

/** = `orderKeys.all` của features/order — khai báo lại để không import chéo feature. */
const ORDER_ROOT_KEY = ["orders"] as const;
/** = `loadPlanKeys.all` của features/load-planning — xe bàn giao / bắt đầu xếp làm đổi trạng thái kế hoạch. */
export const LOAD_PLAN_ROOT_KEY = ["fulfillment-load-plans"] as const;
export const LOAD_LIST_KEY = [...loadKeys.all, "list"] as const;
const T = TOAST_MESSAGES.shipping;

/**
 * Tài xế / mã vận đơn / đặt xe trả chuyến KHÔNG kèm `handoverWarnings` (BE chỉ tính ở GET): ghi thẳng response sẽ làm mất
 * danh sách đơn chưa được phép đi, nút bàn giao mở ra rồi BE từ chối cả xe. Response không có thì giữ danh sách đã có trong
 * cache; lần tải chi tiết kế tiếp tính lại.
 */
function withKnownWarnings(load: Load, cached: Load | undefined): Load {
  if (load.handoverWarnings != null || !cached?.handoverWarnings) return load;
  return { ...load, handoverWarnings: cached.handoverWarnings };
}

/**
 * Bọc mutation trả `Load`: ghi response vào cache chi tiết (không bản cũ hơn) và tải lại khi gặp lỗi
 * dữ liệu cũ. `loadIdOf` có thì huỷ GET chi tiết đang chạy của đúng chuyến đó trước khi gửi — GET về
 * SAU response sẽ ghi đè bằng bản cũ (kiện vừa quét nhảy về "Chưa lên xe", bàn giao dùng version cũ
 * → OPTIMISTIC_LOCK).
 */
export function withLoadCache<TInput>(
  useBase: ReturnType<typeof createMutation<TInput, Load>>,
  loadIdOf?: (input: TInput) => string,
) {
  return function useWithLoadCache(options?: Parameters<typeof useBase>[0]) {
    const queryClient = useQueryClient();
    return useBase({
      ...options,
      onMutate: async (input, context) => {
        if (loadIdOf) {
          await queryClient.cancelQueries({ queryKey: loadKeys.detail(loadIdOf(input)) });
        }
        return options?.onMutate?.(input, context);
      },
      onSuccess: async (load, ...rest) => {
        // GET bắt đầu TRONG lúc POST chạy mang bản cũ hơn response này → huỷ trước khi ghi cache
        await queryClient.cancelQueries({ queryKey: loadKeys.detail(load.loadId) });
        queryClient.setQueryData<Load>(loadKeys.detail(load.loadId), (cached) =>
          cached && cached.version > load.version ? cached : withKnownWarnings(load, cached),
        );
        void queryClient.invalidateQueries({ queryKey: manifestKey(load.loadId) });
        options?.onSuccess?.(load, ...rest);
      },
      onError: (...args) => {
        const [error, input] = args;
        if (isStaleLoadError(error)) {
          void queryClient.invalidateQueries({ queryKey: loadKeys.all });
          void queryClient.invalidateQueries({ queryKey: shipmentKeys.all });
        } else if (loadIdOf) {
          // GET đã bị huỷ ở onMutate nên thay đổi từ máy khác (nếu có) chưa về
          void queryClient.invalidateQueries({ queryKey: loadKeys.detail(loadIdOf(input)) });
        }
        options?.onError?.(...args);
      },
    });
  };
}

export const toastError = (error: unknown) => toast.error(shippingErrorMessage(error));

/** Dialog hiện lỗi inline (`showErrorToast: false`); lỗi dữ liệu cũ vẫn toast vì dialog có thể đóng ngay. */
export const toastIfStale = (error: unknown) => {
  if (isStaleLoadError(error)) toastError(error);
};

const useHandoverLoadBase = withLoadCache(
  createMutation<HandoverLoadInput, Load>(handoverLoad, {
    invalidate: [loadKeys.all, shipmentKeys.all, ORDER_ROOT_KEY, LOAD_PLAN_ROOT_KEY],
    // Dialog bàn giao hiện lỗi inline; lỗi dữ liệu cũ thì toast (dialog có thể đóng ngay khi tải lại)
    showErrorToast: false,
    onError: toastIfStale,
  }),
  (input) => input.loadId,
);

/**
 * Bàn giao chuyến: toast thành công kèm nút "Lô giao →" tới danh sách lô giao, các lô trên xe vừa bàn giao được làm nổi
 * (docs 09 §4.2 bước 8). Người không xem được lô giao chỉ thấy toast.
 */
export function useHandoverLoad(options?: Parameters<typeof useHandoverLoadBase>[0]) {
  const can = usePermissionChecker();
  return useHandoverLoadBase({
    ...options,
    onSuccess: (load, input, ...rest) => {
      const shipmentIds = load.shipments.map((shipment) => shipment.shipmentId);
      toast.success(T.handedOver, undefined, {
        id: `handover:${input.loadId}`,
        action:
          shipmentIds.length > 0 && can(SHIPMENT_PERMISSIONS.read)
            ? {
                label: WF04_NEXT_STEP_LABELS.afterHandover,
                href: `${ADMIN_ROUTES.shipments.list}?${ROW_HIGHLIGHT_PARAM}=${shipmentIds.map(encodeURIComponent).join(",")}`,
              }
            : undefined,
      });
      options?.onSuccess?.(load, input, ...rest);
    },
  });
}
