/**
 * Mutation loại sản phẩm in + gán tay (api-conventions §2.3). Loại / gán tay đổi thì: danh sách loại và mẫu chưa có loại
 * (`print-product-types`), hàng ma trận của cách in (`product-print-methods`) và lựa chọn in màn duyệt đọc
 * (`design-print-choices`) đều đổi. Lỗi hiện trong hộp thoại → tắt toast lỗi mặc định.
 */

import { PRINT_TYPE_LABELS as T } from "@/constants";

import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { isStalePrintMethodError } from "./errors";
import {
  assignVariantType,
  createProductType,
  setProductTypeStatus,
  unassignVariantType,
  updateProductType,
} from "./product-type-api";
import { printMethodKeys, printProductTypeKeys } from "./queries";

const ROOT = [printProductTypeKeys.all, printMethodKeys.all, ["design-print-choices"] as const];
const base = { invalidate: ROOT, showErrorToast: false } as const;

export const useCreateProductType = createMutation(createProductType, { ...base, successMessage: T.created });

export const useUpdateProductType = withStaleRefetch(
  createMutation(updateProductType, { ...base, successMessage: T.saved }),
  ROOT,
  isStalePrintMethodError,
);

export const useSetProductTypeStatus = withStaleRefetch(
  createMutation(setProductTypeStatus, { ...base }),
  ROOT,
  isStalePrintMethodError,
);

export const useAssignVariantType = createMutation(assignVariantType, { ...base, successMessage: T.assigned });

export const useUnassignVariantType = createMutation(unassignVariantType, {
  ...base,
  successMessage: T.unassigned,
});
