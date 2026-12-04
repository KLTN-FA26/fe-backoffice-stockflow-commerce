/**
 * Shipping — thân `POST / PUT /fulfillment/carriers` (BE `CarrierRequest`, docs 09 §4.1: `{code, name, contactName?,
 * contactPhone?, status?, version (PUT)}`) là lớp Input (gửi đi), tách khỏi DTO trả về. BE #569 bỏ `connection`: mọi hãng
 * là hãng ghi tay.
 */

import { z } from "zod";

import { CARRIER_STATUSES } from "@/constants";

export const saveCarrierInputSchema = z.object({
  code: z.string(),
  name: z.string(),
  contactName: z.string().optional(),
  contactPhone: z.string().optional(),
  status: z.enum(CARRIER_STATUSES),
  /** Bắt buộc khi sửa: phiên bản đã đọc. */
  version: z.number().optional(),
});

export type SaveCarrierInput = z.infer<typeof saveCarrierInputSchema>;
