/** Phần 8 — query của số tiền phải trả khách và khoản trừ (hợp đồng API P8 §C1, §D1). */

import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { createDetailQuery, createListQuery, createQueryKeys } from "@/lib/api/query-factory";

import {
  getCustomerCredit,
  getCustomerCreditTotals,
  getOrderPayables,
  listCustomerCredits,
} from "./credit-api";

import type { ListCustomerCreditParams } from "./credit-api";
import type { CustomerCredit, OrderPayables } from "./types";

export const payableKeys = createQueryKeys("payment-order-payables");
export const creditKeys = createQueryKeys<ListCustomerCreditParams>("payment-customer-credits");

/** Số phải trả khách của một đơn — chỉ gọi khi có `payment-refunds:READ` (UI-only, BE kiểm lại). */
export const useOrderPayables = createDetailQuery<OrderPayables>(payableKeys, getOrderPayables);

export const useCustomerCredits = createListQuery<CustomerCredit, ListCustomerCreditParams>(
  creditKeys,
  listCustomerCredits,
);

/** Chi tiết khoản trừ (các lần dùng, `version` cho "khách đổi ý"). */
export const useCustomerCredit = createDetailQuery<CustomerCredit>(creditKeys, getCustomerCredit);

/** Tổng khoản trừ còn lại của khách; nằm dưới `creditKeys.all` nên mọi mutation khoản trừ làm mới luôn. */
export const useCustomerCreditTotals = (customerId: string | null | undefined, enabled = true) =>
  useQuery({
    queryKey: [...creditKeys.all, "summary", customerId ?? ""],
    queryFn: ({ signal }) => getCustomerCreditTotals(customerId ?? "", signal),
    enabled: enabled && !!customerId,
    ...QUERY_TIMES.detail,
  });
