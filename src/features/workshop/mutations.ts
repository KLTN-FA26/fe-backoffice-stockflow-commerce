/**
 * Mutation xưởng in + invalidation (api-conventions §2.3): mọi thay đổi làm mới root `workshops` (màn này và danh bạ xưởng
 * của Đơn sản xuất / bộ khuôn), và những nơi hỏi kho nào, xưởng nào in được: chọn xưởng khi lập Đơn sản xuất, chọn kho cho
 * đơn bán, đề nghị báo giá. Lỗi hiện trong hộp thoại → tắt toast lỗi.
 */

import { SHARED_QUERY_ROOTS, WORKSHOP_LABELS } from "@/constants";
import { createMutation } from "@/lib/api/query-factory";
import { QUERY_ROOTS } from "@/lib/api/query-roots";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { activateWorkshop, createWorkshop, deactivateWorkshop, updateWorkshop } from "./api";
import { isStaleWorkshopError } from "./errors";
import { workshopKeys } from "./queries";

const T = WORKSHOP_LABELS.toast;
const ROOT = [workshopKeys.all];
const AFFECTED = [
  ...ROOT,
  [SHARED_QUERY_ROOTS.productionOrders],
  QUERY_ROOTS.orders,
  QUERY_ROOTS.pricingRequests,
];

function change<TInput, TResult>(fn: (input: TInput) => Promise<TResult>, successMessage: string) {
  return withStaleRefetch(
    createMutation(fn, { invalidate: AFFECTED, successMessage, showErrorToast: false }),
    ROOT,
    isStaleWorkshopError,
  );
}

export const useCreateWorkshop = change(createWorkshop, T.created);
export const useUpdateWorkshop = change(updateWorkshop, T.updated);
export const useDeactivateWorkshop = change(deactivateWorkshop, T.deactivated);
export const useActivateWorkshop = change(activateWorkshop, T.activated);
