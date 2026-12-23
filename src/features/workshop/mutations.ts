/**
 * Mutation xưởng in + invalidation (api-conventions §2.3): mọi thay đổi làm mới root `workshops` (màn này và danh bạ xưởng
 * của Đơn sản xuất / bộ khuôn). Lỗi hiện trong hộp thoại → tắt toast lỗi.
 */

import { WORKSHOP_LABELS } from "@/constants";
import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { activateWorkshop, createWorkshop, deactivateWorkshop, updateWorkshop } from "./api";
import { isStaleWorkshopError } from "./errors";
import { workshopKeys } from "./queries";

const T = WORKSHOP_LABELS.toast;
const ROOT = [workshopKeys.all];

function change<TInput, TResult>(fn: (input: TInput) => Promise<TResult>, successMessage: string) {
  return withStaleRefetch(
    createMutation(fn, { invalidate: ROOT, successMessage, showErrorToast: false }),
    ROOT,
    isStaleWorkshopError,
  );
}

export const useCreateWorkshop = change(createWorkshop, T.created);
export const useUpdateWorkshop = change(updateWorkshop, T.updated);
export const useDeactivateWorkshop = change(deactivateWorkshop, T.deactivated);
export const useActivateWorkshop = change(activateWorkshop, T.activated);
