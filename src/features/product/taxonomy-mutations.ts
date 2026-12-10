/**
 * Mutations thương hiệu + invalidation map (api-conventions §2.3).
 *
 * - Tạo → chỉ danh sách thương hiệu (gồm cả dropdown form sản phẩm, chung gốc khoá).
 * - Sửa thương hiệu → thêm sản phẩm: chi tiết / danh sách SP hiện `brandName` BE nhúng sẵn.
 * - Lỗi do dữ liệu cũ (`isStaleTaxonomyError`) → tải lại danh sách rồi mới gọi onError của màn.
 * Lỗi map inline trong dialog nên tắt toast lỗi mặc định.
 */
import { TOAST_MESSAGES } from "@/constants";
import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { brandKeys, productKeys } from "./queries";
import { createBrand, updateBrand } from "./taxonomy-api";
import { isStaleTaxonomyError } from "./taxonomy-errors";

const TOAST = TOAST_MESSAGES.taxonomy;
const BRAND_LIST = [brandKeys.all] as const;

export const useCreateBrand = createMutation(createBrand, {
  invalidate: BRAND_LIST,
  showErrorToast: false,
  successMessage: TOAST.brandCreated,
});

export const useUpdateBrand = withStaleRefetch(
  createMutation(updateBrand, {
    invalidate: [brandKeys.all, productKeys.all],
    showErrorToast: false,
    successMessage: TOAST.brandUpdated,
  }),
  BRAND_LIST,
  isStaleTaxonomyError,
);
