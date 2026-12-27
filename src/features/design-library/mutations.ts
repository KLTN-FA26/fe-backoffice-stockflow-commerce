/**
 * Mutation của kho mẫu: mọi thay đổi làm mới cả danh sách lẫn nhóm (số mẫu của nhóm). Lỗi hiện trong hộp thoại → tắt
 * toast lỗi mặc định; lỗi dữ liệu cũ thì tải lại trước.
 */

import { DESIGN_LIBRARY_LABELS as L } from "@/constants";

import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import {
  createLibraryGroup,
  createLibraryItem,
  deleteLibraryItem,
  replaceLibraryDrawing,
  setLibraryItemStatus,
  updateLibraryGroup,
  updateLibraryItem,
} from "./api";
import { saveLibrarySample } from "./api-samples";
import { saveLibraryText } from "./api-texts";
import { isStaleLibraryError } from "./errors";
import { designLibraryKeys } from "./queries";

import type { MutationHook } from "@/lib/api/stale-refetch";

const ROOT = [designLibraryKeys.all];
const base = { invalidate: ROOT, showErrorToast: false } as const;
const guarded = <TInput, TResult>(hook: MutationHook<TInput, TResult>) =>
  withStaleRefetch(hook, ROOT, isStaleLibraryError);

export const useCreateLibraryItem = guarded(
  createMutation(createLibraryItem, { ...base, successMessage: L.created }),
);
export const useUpdateLibraryItem = guarded(
  createMutation(updateLibraryItem, { ...base, successMessage: L.saved }),
);
export const useReplaceLibraryDrawing = guarded(
  createMutation(replaceLibraryDrawing, { ...base, successMessage: L.replaced }),
);
/** Màn soạn tự báo: câu khác nhau giữa lưu nháp, lưu mẫu đang hiện và hiện luôn. */
export const useSaveLibraryText = guarded(createMutation(saveLibraryText, base));
export const useSaveLibrarySample = guarded(createMutation(saveLibrarySample, base));
export const useSetLibraryItemStatus = guarded(createMutation(setLibraryItemStatus, base));
export const useDeleteLibraryItem = guarded(createMutation(deleteLibraryItem, base));
export const useCreateLibraryGroup = guarded(
  createMutation(createLibraryGroup, { ...base, successMessage: L.groupCreated }),
);
export const useUpdateLibraryGroup = guarded(
  createMutation(updateLibraryGroup, { ...base, successMessage: L.groupSaved }),
);
