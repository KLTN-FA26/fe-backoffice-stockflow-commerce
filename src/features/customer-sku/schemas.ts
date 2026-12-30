import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";
import { productCustomerSkuSchema } from "@/lib/references/customer-skus";

/**
 * BE `CustomerSkuListItemResponse` (`GET /customer-skus/listing`, `GET /customer-skus/{id}`): các field của mọi danh sách
 * SKU riêng, kèm sản phẩm và trạng thái quy cách gốc. Trạng thái cha đọc lỏng: chỉ so với PUBLISHED.
 */
export const customerSkuItemSchema = productCustomerSkuSchema.extend({
  /** Lúc thiết kế được duyệt và SKU được cấp. */
  createdAt: z.string(),
  /** Chỉ có khi OBSOLETE. */
  obsoletedAt: z.string().nullish(),
  productCode: z.string().nullish(),
  productName: z.string().nullish(),
  productStatus: z.string().nullish(),
  sourceStatus: z.string().nullish(),
});

export const customerSkuPageSchema = bePageSchema(customerSkuItemSchema);
