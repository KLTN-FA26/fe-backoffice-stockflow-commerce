/**
 * Phần 8 — API số tiền phải trả khách và khoản trừ (BE `CustomerPayableController`; hợp đồng API P8 §C1, §C2, §D1, §D2).
 * Không quyền mới: đọc `payment-refunds:READ`; Sale ghi lựa chọn / khách đổi ý `sales-order-holds:UPDATE`. Parse tại biên.
 */

import { api } from "@/lib/api/client";

import {
  customerCreditDtoSchema,
  customerCreditPageDtoSchema,
  customerCreditTotalsDtoSchema,
  orderPayablesDtoSchema,
} from "./credit-schemas";

import type { CustomerCreditStatus } from "@/constants/payment";
import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type {
  CreditRefundConversionInput,
  CustomerCredit,
  CustomerCreditTotals,
  OrderPayables,
  PayableChoiceInput,
} from "./types";

const seg = encodeURIComponent;
const CREDITS = "/customer-credits";

/** `GET /orders/{orderId}/payables` — 4 số của phần hoàn và từng số phải trả khách (docs 15 §5.2, BR-39). */
export async function getOrderPayables(
  orderId: string,
  signal?: AbortSignal,
): Promise<OrderPayables> {
  const { data } = await api.get<unknown>(`/orders/${seg(orderId)}/payables`, { signal });
  return orderPayablesDtoSchema.parse(data);
}

/** Sale ghi lựa chọn của khách (TT-11): REFUND / CREDIT, kèm `version` của số phải trả (khoá lạc quan). */
export async function choosePayable(
  input: { orderId: string; payableId: string; version: number } & PayableChoiceInput,
): Promise<OrderPayables> {
  const { data } = await api.post<unknown>(
    `/orders/${seg(input.orderId)}/payables/${seg(input.payableId)}/choice`,
    {
      choice: input.choice,
      version: input.version,
      ...(input.note ? { note: input.note } : {}),
    },
  );
  return orderPayablesDtoSchema.parse(data);
}

export interface ListCustomerCreditParams extends ListQueryParams {
  customerId?: string;
  status?: CustomerCreditStatus;
  sourceOrderId?: string;
}

/** `GET /customer-credits` — mới thay đổi trước; BE không nhận `sort`. */
export async function listCustomerCredits(
  params: ListCustomerCreditParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<CustomerCredit>> {
  const query = new URLSearchParams({
    page: String(Math.max(0, params.page ?? 0)),
    size: String(params.size ?? 20),
  });
  if (params.customerId) query.set("customerId", params.customerId);
  if (params.status) query.set("status", params.status);
  if (params.sourceOrderId) query.set("sourceOrderId", params.sourceOrderId);
  const { data } = await api.get<unknown>(CREDITS, { params: query, signal });
  return customerCreditPageDtoSchema.parse(data);
}

/** `GET /customer-credits/summary?customerId=` — tổng còn lại (TT-12: chỉ xem, không trừ vào nợ). */
export async function getCustomerCreditTotals(
  customerId: string,
  signal?: AbortSignal,
): Promise<CustomerCreditTotals> {
  const { data } = await api.get<unknown>(`${CREDITS}/summary`, {
    params: new URLSearchParams({ customerId }),
    signal,
  });
  return customerCreditTotalsDtoSchema.parse(data);
}

/** `GET /customer-credits/{creditId}` — kèm các lần dùng (phiếu đối trừ). */
export async function getCustomerCredit(
  creditId: string,
  signal?: AbortSignal,
): Promise<CustomerCredit> {
  const { data } = await api.get<unknown>(`${CREDITS}/${seg(creditId)}`, { signal });
  return customerCreditDtoSchema.parse(data);
}

/** Khách đổi ý (docs 15 §4.5 bước 16b): toàn bộ phần còn lại của khoản trừ thành còn phải hoàn của đơn nguồn. */
export async function convertCreditToRefund(
  input: { creditId: string; version: number } & CreditRefundConversionInput,
): Promise<CustomerCredit> {
  const { data } = await api.post<unknown>(`${CREDITS}/${seg(input.creditId)}/refund-conversion`, {
    reason: input.reason,
    version: input.version,
  });
  return customerCreditDtoSchema.parse(data);
}
