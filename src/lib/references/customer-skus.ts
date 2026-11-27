/**
 * SKU riêng của một khách — BE `GET /api/v1/customer-skus?customerId[&productId]` (`product-variants:READ`,
 * kltn-docs 12 §4.6 bước 18; 01 §1 "SKU thành phẩm theo mẫu của khách"). SKU riêng chỉ sinh khi thiết kế của
 * khách được duyệt, không tạo tay. Đặt ở `lib/` để màn bảng giá khách / báo giá dùng mà không import
 * `features/product`.
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

/**
 * BE `CustomerSkuResponse`. Từ BE #491 SKU riêng là bảng `product.customer_skus`, không còn là một biến thể: id của nó
 * là `id` (trước là `variantId`, giá trị giữ nguyên), quy cách gốc là `sourceVariantId`.
 */
export const customerSkuSchema = z.object({
  id: z.string(),
  productId: z.string(),
  sku: z.string(),
  name: z.string(),
  ownerCustomerId: z.string(),
  designSnapshotId: z.string().nullish(),
  /** Quy cách gốc (biến thể của danh mục) mà thiết kế được vẽ trên đó — SKU đóng theo thùng của quy cách này. */
  sourceVariantId: z.string().nullish(),
  sourceSku: z.string().nullish(),
  status: z.enum(["ACTIVE", "BLOCKED", "OBSOLETE"]),
  /** Số cái / thùng của thùng quy cách gốc (01 BR-03); null khi quy cách gốc chưa có đúng một thùng. */
  unitsPerCarton: z.number().int().nullish(),
  taxClass: z.string().nullish(),
  taxRate: z.number().nullish(),
});
export type CustomerSku = z.infer<typeof customerSkuSchema>;

export const customerSkuKeys = {
  all: ["references", "customer-skus"] as const,
  list: (customerId: string, productId?: string) =>
    [...customerSkuKeys.all, customerId, productId ?? ""] as const,
};

export async function fetchCustomerSkus(
  customerId: string,
  productId?: string,
  signal?: AbortSignal,
): Promise<CustomerSku[]> {
  const params = new URLSearchParams({ customerId });
  if (productId) params.set("productId", productId);
  const { data } = await api.get<unknown>("/customer-skus", { params, signal });
  return z.array(customerSkuSchema).parse(data);
}

/** `enabled = false` khi thiếu `product-variants:READ` hoặc chưa chọn khách — không gọi để khỏi 403. */
export function useCustomerSkus(
  customerId: string | null | undefined,
  enabled: boolean,
  productId?: string,
) {
  return useQuery({
    queryKey: customerSkuKeys.list(customerId ?? "", productId),
    queryFn: ({ signal }) => fetchCustomerSkus(customerId ?? "", productId, signal),
    enabled: enabled && Boolean(customerId),
    ...QUERY_TIMES.list,
  });
}

export type CustomerSkuAction = "activate" | "block" | "obsolete";

const ACTION_PATH: Record<CustomerSkuAction, string> = {
  activate: "activation",
  block: "blocking",
  obsolete: "obsoletion",
};

/**
 * Khoá / mở lại / ngừng dùng một SKU riêng (docs 01 §2: Quản lý kinh doanh khoá / ngừng dùng SKU riêng) — BE #491
 * `POST /customer-skus/{id}/blocking | activation | obsoletion` (`CustomerSkuController`): tạm chặn cần
 * `product-variants:UPDATE`, kích hoạt / ngừng dùng cần `APPROVE`.
 */
export async function transitionCustomerSku(input: {
  sku: CustomerSku;
  action: CustomerSkuAction;
}): Promise<void> {
  await api.post(`/customer-skus/${encodeURIComponent(input.sku.id)}/${ACTION_PATH[input.action]}`);
}

/** Khoá SKU riêng của form báo giá (`features/quote/queries.ts` `customerSkuKeys.all`) — làm mới cùng lúc. */
const QUOTE_CUSTOMER_SKU_KEY = ["customer-skus"] as const;

/**
 * Thành công: làm mới SKU riêng của khách (màn khách hàng và form báo giá). SKU vừa đổi trạng thái ở nơi khác
 * (`INVALID_CUSTOMER_SKU_TRANSITION`) → tải lại danh sách trước khi báo.
 */
export const useTransitionCustomerSku = withStaleRefetch(
  createMutation(transitionCustomerSku, {
    invalidate: [customerSkuKeys.all, QUOTE_CUSTOMER_SKU_KEY],
    showErrorToast: false,
    successMessage: "Đã đổi trạng thái SKU riêng",
  }),
  [customerSkuKeys.all],
  ["INVALID_CUSTOMER_SKU_TRANSITION"],
);

/** Lỗi chuyển trạng thái SKU riêng → câu tiếng Việt. */
export function customerSkuActionError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "INVALID_CUSTOMER_SKU_TRANSITION") {
      return "SKU đã đổi trạng thái hoặc chưa thể chuyển: kích hoạt cần SKU đang tạm chặn, sản phẩm đã duyệt và đăng bán, quy cách gốc đang hoạt động. Dữ liệu đã được tải lại.";
    }
    if (error.code === "CUSTOMER_SKU_NOT_FOUND") {
      return "Không tìm thấy SKU riêng này — có thể đã bị xoá. Hãy tải lại trang.";
    }
    if (error.status === 403) return "Bạn không có quyền đổi trạng thái SKU riêng.";
  }
  return "Không đổi được trạng thái SKU riêng. Vui lòng thử lại.";
}
