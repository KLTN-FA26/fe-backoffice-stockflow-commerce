import { useQueryClient } from "@tanstack/react-query";

import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";
import { customerSkuKeys } from "@/lib/references/customer-skus";

import {
  createProduct,
  discontinueProduct,
  publishProduct,
  unpublishProduct,
  updateProduct,
} from "./api";
import { isStaleAttributeError } from "./attribute-errors";
import { attributeKeys } from "./attribute-queries";
import { deleteProduct } from "./lifecycle-api";
import { PRODUCT_HISTORY_ROOT, productKeys } from "./queries";
import { isStaleProductError } from "./transition-errors";
import { variantListingKeys } from "./variant-listing-keys";
import { variantKeys } from "./variant-queries";

import type { MutationHook } from "@/lib/api/stale-refetch";
import type { CreateProductInput, ProductPublication, UpdateProductInput } from "./schemas";
import type { Product } from "./types";
import type {
  DiscontinueProductInput,
  DiscontinueProductResult,
  UnpublishProductInput,
} from "./api";

/** Sản phẩm không còn listing riêng (slug/SEO nằm ở quy cách, kltn-docs 13 chốt lại 2026-12-02). */
const PRODUCT_AND_LISTING = [productKeys.all];
/**
 * Xuất bản / ngừng xuất bản / ngừng kinh doanh đổi luôn trạng thái quy cách ở BE (docs 01 §5.1–5.2, chốt lại
 * 2026-12-04): ngừng xuất bản → quy cách Published thành Unpublished "do sản phẩm", xuất bản lại → các quy cách đó về
 * Published, ngừng kinh doanh → `variants.obsoleteAll`. Trang quy cách trên sàn (`variant-listing`) đổi theo.
 */
const WITH_VARIANTS = [...PRODUCT_AND_LISTING, variantKeys.all, variantListingKeys.all];
/**
 * BE `ProductVariantService.obsoleteAll`: ngừng kinh doanh cũng ngừng dùng mọi SKU riêng của khách trên sản phẩm →
 * làm mới SKU riêng ở tab "SKU khách", thẻ ở trang khách và form báo giá (`features/quote` khoá `["customer-skus"]`).
 */
const WITH_CUSTOMER_SKUS = [...WITH_VARIANTS, customerSkuKeys.all, ["customer-skus"] as const];
/** Mọi danh sách sản phẩm (`productKeys.list(params)` = `["products", "list", params]`). */
const PRODUCT_LISTS = [...productKeys.all, "list"] as const;

/**
 * Mutation vòng đời: 409 OPTIMISTIC_LOCK / INVALID_PRODUCT_STATUS_TRANSITION (`isStaleProductError`)
 * → tải lại chi tiết sản phẩm, để nút hiện đúng trạng thái thật và lần sau gửi đúng `version`.
 */
const lifecycle = <TInput extends string | { id: string }, TResult>(
  useBase: MutationHook<TInput, TResult>,
) =>
  withStaleRefetch(
    useBase,
    (input: TInput) => [productKeys.detail(typeof input === "string" ? input : input.id)],
    isStaleProductError,
  );

// Tạo kèm trục mà thuộc tính / giá trị vừa bị xoá → câu lỗi nói "Đã tải lại": tải lại từ điển của form.
export const useCreateProduct = withStaleRefetch(
  createMutation<CreateProductInput, Product>(createProduct, {
    invalidate: PRODUCT_AND_LISTING,
    showErrorToast: false,
    successMessage: "Tạo sản phẩm thành công",
  }),
  [attributeKeys.all],
  isStaleAttributeError,
);

export const useUpdateProduct = createMutation<{ id: string } & UpdateProductInput, Product>(
  updateProduct,
  {
    invalidate: PRODUCT_AND_LISTING,
    showErrorToast: false,
    successMessage: "Cập nhật sản phẩm thành công",
  },
);

export const useDiscontinueProduct = lifecycle(
  createMutation<DiscontinueProductInput, DiscontinueProductResult>(discontinueProduct, {
    invalidate: WITH_CUSTOMER_SKUS,
    showErrorToast: false,
    successMessage: "Đã ngừng kinh doanh sản phẩm",
  }),
);

type DeleteProductInput = { id: string; version: number };

/** Khoá của một sản phẩm đã xoá: chi tiết, lịch sử, biến thể / trục / ảnh. */
const deletedProductKeys = (id: string) => [
  productKeys.detail(id),
  [...PRODUCT_HISTORY_ROOT, id],
  variantKeys.product(id),
];

/**
 * Xoá nháp (BE `ProductService.deleteDraft`, xoá hẳn): BỎ bản đã xoá khỏi cache thay vì làm mới —
 * làm mới chi tiết đang mount sẽ gọi lại ra 404 trước khi rời trang, còn giữ cache thì Back hiện
 * lại sản phẩm đã xoá. Chỉ danh sách sản phẩm được làm mới.
 */
function withDeletedProductDropped(
  useBase: MutationHook<DeleteProductInput, void>,
): MutationHook<DeleteProductInput, void> {
  return function useDropDeletedProduct(options) {
    const queryClient = useQueryClient();
    return useBase({
      ...options,
      onSuccess: (...args) => {
        for (const queryKey of deletedProductKeys(args[1].id)) {
          queryClient.removeQueries({ queryKey });
        }
        options?.onSuccess?.(...args);
      },
    });
  };
}

export const useDeleteProduct = lifecycle(
  withDeletedProductDropped(
    createMutation<DeleteProductInput, void>(deleteProduct, {
      invalidate: [PRODUCT_LISTS],
      showErrorToast: false,
      successMessage: "Đã xoá sản phẩm",
    }),
  ),
);

/** Xuất bản / xuất bản lại — trả quy cách không về lại được (`variantsLeftUnpublished`) để màn hình báo. */
export const usePublishProduct = lifecycle(
  createMutation<string, ProductPublication>(publishProduct, {
    invalidate: WITH_VARIANTS,
    showErrorToast: false,
    successMessage: "Xuất bản sản phẩm thành công",
  }),
);

export const useUnpublishProduct = lifecycle(
  createMutation<UnpublishProductInput, void>(unpublishProduct, {
    invalidate: WITH_VARIANTS,
    showErrorToast: false,
    successMessage: "Đã ngừng xuất bản sản phẩm",
  }),
);
