/**
 * Đổi địa chỉ giao — API layer (`PUT /orders/{id}/shipping-address`, BE WF04 G2; docs 17 §4.7, BR-16).
 *
 * Tách khỏi `api.ts` (giới hạn 200 dòng / file); cùng quy ước: path không có `v1`, parse zod một lần ở biên.
 * BE `sales-order-addresses:UPDATE` (scope ALL). Trả `OrderResponse`; cùng địa chỉ lần nữa BE không đổi gì và không ghi
 * lịch sử. 404 ADDRESS_NOT_FOUND (không phải địa chỉ của khách), 409 ORDER_ADDRESS_LOCKED (đã dán nhãn / bước không cho đổi).
 */

import { api } from "@/lib/api/client";
import { idempotencyRequestConfig } from "@/lib/api/idempotency";

import { toOrder } from "./api";
import { orderDtoSchema } from "./schemas";

import type { ShippingAddressChangeBody } from "./address-change-schemas";
import type { OrderMutationVars } from "./api";
import type { Order } from "./types";

/**
 * AC3 (HOP-DONG-API-2 §C3): after signing the body also carries `note`, exactly one of `evidenceUploadId` /
 * `evidenceMessageId` and `surcharge` (before VAT); a DRAFT order sends the address only (`toAddressChangeBody`).
 */
export type ChangeShippingAddressInput = OrderMutationVars<ShippingAddressChangeBody>;

export async function changeShippingAddress(input: ChangeShippingAddressInput): Promise<Order> {
  const { id, idempotencyKey, ...body } = input;
  const { data } = await api.put<unknown>(
    `/orders/${encodeURIComponent(id)}/shipping-address`,
    {
      shippingAddressId: body.shippingAddressId,
      ...(body.note !== undefined ? { note: body.note } : {}),
      ...(body.evidenceUploadId ? { evidenceUploadId: body.evidenceUploadId } : {}),
      ...(body.evidenceMessageId ? { evidenceMessageId: body.evidenceMessageId } : {}),
      ...(body.surcharge !== undefined ? { surcharge: body.surcharge } : {}),
    },
    idempotencyRequestConfig(idempotencyKey),
  );
  return toOrder(orderDtoSchema.parse(data));
}
