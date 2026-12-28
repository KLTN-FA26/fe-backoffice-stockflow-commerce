import type { z } from "zod";
import type { CustomerSkuStatus } from "@/constants";
import type { customerSkuItemSchema, customerSkuPageSchema } from "./schemas";

export type CustomerSkuItem = z.infer<typeof customerSkuItemSchema>;
export type CustomerSkuPage = z.infer<typeof customerSkuPageSchema>;

/** Tham số BE `GET /customer-skus/listing`; vắng = không lọc. */
export interface CustomerSkuListParams {
  page: number;
  size: number;
  q?: string;
  sku?: string;
  name?: string;
  customerId?: string;
  productId?: string;
  product?: string;
  sourceSku?: string;
  status?: readonly CustomerSkuStatus[];
  /** Ngày (Asia/Ho_Chi_Minh), tính cả hai đầu. */
  createdFrom?: string;
  createdTo?: string;
  sort?: string;
}
