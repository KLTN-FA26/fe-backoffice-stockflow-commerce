/**
 * Mutation kế hoạch xếp xe + invalidation (api-conventions §2.3). Thành công hay lỗi dữ liệu cũ (`isStaleLoadPlanError`:
 * OPTIMISTIC_LOCK, trạng thái đã khác, xe vừa bị bỏ kiện…) đều tải lại danh sách, chi tiết, bố cục, đối chiếu và lô ứng
 * viên qua khoá gốc, để lần thử sau gửi đúng `expectedVersion`. Lỗi hiện trong dialog / khung đã map tiếng Việt nên không
 * bật toast lỗi.
 */

import {
  ADMIN_ROUTES,
  ROW_HIGHLIGHT_PARAM,
  SHARED_QUERY_ROOTS,
  SHIPMENT_PERMISSIONS,
  TOAST_MESSAGES,
  WF04_NEXT_STEP_LABELS,
} from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";
import { toast } from "@/components/shared/Toast";

import { createLoadPlan, setLoadPlanInputs } from "./api";
import {
  acceptPreview,
  cancelPlanControlled,
  discardPreview,
  dropVehicleFromPlan,
  previewPlan,
  previewVehicle,
  removeShipmentFromPlan,
  runPlanStep,
  savePlacements,
} from "./api-steps";
import { isStaleLoadPlanError } from "./errors";
import { loadPlanKeys } from "./queries";

import type { PlanStepKind } from "./plan-types";

const T = TOAST_MESSAGES.loadPlan;
const ROOT = [loadPlanKeys.all];
/** = `loadKeys.all` của features/shipping — các xe của kế hoạch là chuyến xe; không import chéo feature. */
const LOAD_ROOT = [SHARED_QUERY_ROOTS.fulfillmentLoads];
const base = { invalidate: ROOT, showErrorToast: false } as const;

const STEP_TOASTS: Record<PlanStepKind, string> = {
  calculate: T.calculated,
  acknowledge: T.acknowledged,
  confirm: T.confirmed,
  reopen: T.reopened,
  cancel: T.cancelled,
};

/** Không toast thành công: màn lập kế hoạch còn phải tính xếp xe rồi mới báo một lần. */
export const useCreateLoadPlan = withStaleRefetch(
  createMutation(createLoadPlan, base),
  ROOT,
  isStaleLoadPlanError,
);

/** Không toast thành công: hộp thoại đổi đầu vào còn phải tính lại xe rồi mới báo một lần ("Đã tính xếp xe"). */
export const useSetLoadPlanInputs = withStaleRefetch(
  createMutation(setLoadPlanInputs, base),
  ROOT,
  isStaleLoadPlanError,
);

const usePlanStepBase = withStaleRefetch(
  createMutation(runPlanStep, base),
  ROOT,
  isStaleLoadPlanError,
);

/**
 * Tính, xác nhận kiện chưa xếp, chốt, mở lại, huỷ — một mutation, rẽ nhánh theo `kind`. Chốt kế hoạch tạo mỗi xe một chuyến:
 * toast kèm nút "Chuyến xe →" tới danh sách chuyến, các chuyến vừa tạo được làm nổi (docs 09 §4.2 bước 5 → bước 6).
 */
export function usePlanStep(options?: Parameters<typeof usePlanStepBase>[0]) {
  const can = usePermissionChecker();
  return usePlanStepBase({
    ...options,
    onSuccess: (plan, step, ...rest) => {
      const loadIds =
        step.kind === "confirm"
          ? plan.vehicles.flatMap((vehicle) => (vehicle.load ? [vehicle.load.loadId] : []))
          : [];
      toast.success(STEP_TOASTS[step.kind], undefined, {
        id: step.kind === "confirm" ? `plan-confirmed:${plan.loadPlanId}` : undefined,
        action:
          loadIds.length > 0 && can(SHIPMENT_PERMISSIONS.read)
            ? {
                label: WF04_NEXT_STEP_LABELS.afterPlanConfirmed,
                href: `${ADMIN_ROUTES.loads.list}?${ROW_HIGHLIGHT_PARAM}=${loadIds.map(encodeURIComponent).join(",")}`,
              }
            : undefined,
      });
      options?.onSuccess?.(plan, step, ...rest);
    },
  });
}

/**
 * Huỷ có kiểm soát cả kế hoạch sau khi đã xếp hàng (SCRUM-474): ngoài kế hoạch còn tải lại chuyến xe (các xe huỷ theo, kiện bị
 * khoá hiện ở ô quét dỡ). Lỗi hiện trong hộp thoại.
 */
export const useCancelPlanControlled = withStaleRefetch(
  createMutation(cancelPlanControlled, {
    invalidate: [loadPlanKeys.all, LOAD_ROOT],
    showErrorToast: false,
    successMessage: T.controlledCancelled,
  }),
  ROOT,
  isStaleLoadPlanError,
);

/**
 * Bỏ xe chưa xếp khỏi kế hoạch (SCRUM-474 UNLOAD-DROP): ngoài kế hoạch (nay hoàn tất, xe biến khỏi danh sách) còn tải lại
 * chuyến xe (chuyến của xe đã huỷ) và danh sách ứng viên (kiện quay về chờ kế hoạch mới). Lỗi hiện trong hộp thoại.
 */
export const useDropVehicleFromPlan = withStaleRefetch(
  createMutation(dropVehicleFromPlan, {
    invalidate: [loadPlanKeys.all, LOAD_ROOT],
    showErrorToast: false,
    successMessage: T.vehicleDropped,
  }),
  ROOT,
  isStaleLoadPlanError,
);

/** Gỡ một lô giao khỏi kế hoạch PLANNED: tải lại kế hoạch và lô ứng viên (kiện của lô chờ kế hoạch khác). */
export const useRemoveShipmentFromPlan = withStaleRefetch(
  createMutation(removeShipmentFromPlan, { ...base, successMessage: T.shipmentRemoved }),
  ROOT,
  isStaleLoadPlanError,
);

/**
 * Tính xếp xe cả kế hoạch / một xe mà CHƯA lưu (XEP-THU): không tải lại gì, không toast (kết quả hiện ở khung "Kết quả chưa
 * lưu"); lỗi hiện ở nơi gọi. 409 dữ liệu cũ vẫn tải lại kế hoạch để lần tính sau gửi đúng `expectedVersion`.
 */
export const usePreviewPlan = withStaleRefetch(
  createMutation(previewPlan, { showErrorToast: false }),
  ROOT,
  isStaleLoadPlanError,
);

export const usePreviewVehicle = withStaleRefetch(
  createMutation(previewVehicle, { showErrorToast: false }),
  ROOT,
  isStaleLoadPlanError,
);

/** "Lưu kết quả này": tải lại kế hoạch + bố cục + đối chiếu; thông báo theo loại kết quả. Lỗi hiện ở khung kết quả. */
export const useAcceptPreview = withStaleRefetch(
  createMutation(acceptPreview, {
    ...base,
    onSuccess: (_plan, input) =>
      toast.success(input.kind === "VEHICLE" ? T.vehiclePreviewSaved : T.previewSaved),
  }),
  ROOT,
  isStaleLoadPlanError,
);

/** "Bỏ, giữ bản cũ": im lặng, kết quả không còn cũng không sao (BE 204). */
export const useDiscardPreview = createMutation(discardPreview, { showErrorToast: false });

/**
 * Lưu bố cục xếp tay. Không toast lỗi: 422 (vi phạm theo kiện) và 409 (đổi từ nơi khác) do trình soạn tự hiện để giữ
 * nguyên bản chỉnh; 409 và các lỗi "dữ liệu đã cũ" vẫn tải lại kế hoạch + bố cục (qua `withStaleRefetch`).
 */
export const useSavePlacements = withStaleRefetch(
  createMutation(savePlacements, { ...base, successMessage: T.placementsSaved }),
  ROOT,
  isStaleLoadPlanError,
);
