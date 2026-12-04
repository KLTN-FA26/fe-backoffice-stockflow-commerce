import { useQuery } from "@tanstack/react-query";

import { createMutation } from "@/lib/api/query-factory";

import { getVariantListing, saveVariantListing } from "./variant-listing-api";
import { variantListingKeys } from "./variant-listing-keys";
import { variantKeys } from "./variant-queries";

import type { ListingFormValues } from "./listing-schemas";
import type { VariantListing } from "./variant-listing-schemas";

export { variantListingKeys };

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
