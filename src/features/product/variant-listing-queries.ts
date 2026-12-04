import { useQuery } from "@tanstack/react-query";

import { createMutation } from "@/lib/api/query-factory";
import { toast } from "@/components/shared/Toast";

import { listingErrorMessage } from "./listing-errors";
import { productKeys } from "./queries";
import { getVariantListing, saveVariantListing, setVariantOnShelf } from "./variant-listing-api";
import { variantKeys } from "./variant-queries";

import type { ListingFormValues } from "./listing-schemas";
import type { VariantListing } from "./variant-listing-schemas";

export const variantListingKeys = {
  all: ["variant-listing"] as const,
  one: (productId: string, variantId: string) => ["variant-listing", productId, variantId] as const,
};

export function useVariantListing(productId: string, variantId: string, enabled = true) {
  return useQuery({
    queryKey: variantListingKeys.one(productId, variantId),
    queryFn: ({ signal }) => getVariantListing(productId, variantId, signal),
    enabled: enabled && Boolean(productId && variantId),
  });
}

/** Sửa slug / SEO: làm mới trang quy cách và danh sách quy cách (cột "Trên sàn"). */
export const useSaveVariantListing = createMutation<
  { productId: string; variantId: string; version: number; values: ListingFormValues },
  VariantListing
>(saveVariantListing, {
  invalidate: [variantListingKeys.all, variantKeys.all],
  showErrorToast: false,
  successMessage: "Đã lưu trang quy cách trên cửa hàng",
});

/**
 * Đánh dấu / gỡ khỏi sàn: làm mới cả sản phẩm — xuất bản sản phẩm cần ≥ 1 quy cách đã đánh dấu (13 BR-19, Q13).
 */
export const useSetVariantOnShelf = createMutation<
  { productId: string; variantId: string; publish: boolean },
  VariantListing
>(setVariantOnShelf, {
  invalidate: [variantListingKeys.all, variantKeys.all, productKeys.all],
  // Toast tiếng Việt (`listingErrorMessage`) thay cho toast mặc định in nguyên câu tiếng Anh của BE.
  showErrorToast: false,
  onError: (error) => toast.error(listingErrorMessage(error)),
});
