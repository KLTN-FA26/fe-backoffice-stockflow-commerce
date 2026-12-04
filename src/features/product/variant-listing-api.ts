import { api } from "@/lib/api/client";

import { normalizeSlug } from "./listing-schemas";
import { beVariantListingSchema } from "./variant-listing-schemas";

import type { ListingFormValues } from "./listing-schemas";
import type { VariantListing } from "./variant-listing-schemas";

const path = (productId: string, variantId: string) =>
  `/products/${encodeURIComponent(productId)}/variants/${encodeURIComponent(variantId)}`;

export async function getVariantListing(
  productId: string,
  variantId: string,
  signal?: AbortSignal,
): Promise<VariantListing> {
  const { data } = await api.get<unknown>(`${path(productId, variantId)}/ecommerce`, { signal });
  return beVariantListingSchema.parse(data);
}

/** PUT `/ecommerce` — slug đã chuẩn hoá như BE (`Listing.normalizeSlug`), SEO trống thì không gửi. */
export async function saveVariantListing(input: {
  productId: string;
  variantId: string;
  version: number;
  values: ListingFormValues;
}): Promise<VariantListing> {
  const { data } = await api.put<unknown>(`${path(input.productId, input.variantId)}/ecommerce`, {
    version: input.version,
    slug: normalizeSlug(input.values.slug),
    seoTitle: input.values.seoTitle.trim() || undefined,
    seoDescription: input.values.seoDescription.trim() || undefined,
  });
  return beVariantListingSchema.parse(data);
}

/** Đánh dấu lên sàn (`publish`) hoặc gỡ khỏi sàn — BE kiểm điều kiện (13 BR-19). */
export async function setVariantOnShelf(input: {
  productId: string;
  variantId: string;
  publish: boolean;
}): Promise<VariantListing> {
  const { data } = await api.post<unknown>(
    `${path(input.productId, input.variantId)}/${input.publish ? "publication" : "unpublication"}`,
  );
  return beVariantListingSchema.parse(data);
}
