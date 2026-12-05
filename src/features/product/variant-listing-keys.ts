/** Query key trang quy cách trên cửa hàng — tách riêng để `variant-queries` và `mutations` dùng mà không vòng import. */
export const variantListingKeys = {
  all: ["variant-listing"] as const,
  one: (productId: string, variantId: string) => ["variant-listing", productId, variantId] as const,
};
