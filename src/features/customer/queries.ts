import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { ADMIN_ROUTES, CUSTOMER_FALLBACK_LABEL } from "@/constants";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { createDetailQuery, createListQuery, createQueryKeys } from "@/lib/api/query-factory";

import {
  getCreditProfile,
  getCustomer,
  getCustomerStatusHistory,
  getLegalProfile,
  getPortalInvitation,
  listCustomers,
} from "./api";
import { listCustomerContacts } from "./contacts-api";
import { getCreditPosition } from "./credit-profile-api";
import { listCustomerQuotes } from "./documents-api";
import { getNextAwaitingSchedule, getPaymentSchedule } from "./payment-schedule-api";
import { listSalesContacts } from "./list-extras-api";

import type { QueueItem } from "@/components/backoffice/NextInQueue";
import type { ListCustomerParams } from "./api";
import type { CustomerDocumentsParams } from "./documents-api";
import type { Customer } from "./types";

export const customerKeys = createQueryKeys<ListCustomerParams>("customers");

export const useCustomers = createListQuery<Customer, ListCustomerParams>(
  customerKeys,
  listCustomers,
);
export const useCustomer = createDetailQuery<Customer>(customerKeys, getCustomer);

const sub = (id: string, name: string) => [...customerKeys.detail(id), name] as const;

export function useCustomerStatusHistory(id: string, enabled = true) {
  return useQuery({
    queryKey: sub(id, "status-history"),
    queryFn: ({ signal }) => getCustomerStatusHistory(id, signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}

/** Trạng thái lời mời — BE chỉ cho SALES_STAFF / ECOMMERCE_ADMIN (role check trong controller). */
export function usePortalInvitation(id: string, enabled = true) {
  return useQuery({
    queryKey: sub(id, "portal-invitation"),
    queryFn: ({ signal }) => getPortalInvitation(id, signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}

export function useCreditProfile(id: string, enabled = true) {
  return useQuery({
    queryKey: sub(id, "credit-profile"),
    queryFn: ({ signal }) => getCreditProfile(id, signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}

/** S-1: lịch thanh toán mặc định (`customer-payment-schedules:READ`). */
export function usePaymentSchedule(id: string, enabled = true) {
  return useQuery({
    queryKey: sub(id, "payment-schedule"),
    queryFn: ({ signal }) => getPaymentSchedule(id, signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}

/**
 * The next schedule waiting for accounting, read once this customer's has been dealt with. `undefined` until there is an
 * answer that no longer holds this customer; `null` when none is left.
 */
export function useNextPaymentSchedule(
  customerId: string,
  enabled: boolean,
): QueueItem | null | undefined {
  const { data } = useQuery({
    // Under the customers' root: the approval that enables this read refreshes it as well
    queryKey: [...customerKeys.all, "payment-schedules", "next"] as const,
    queryFn: ({ signal }) => getNextAwaitingSchedule(signal),
    enabled,
    ...QUERY_TIMES.list,
  });
  if (!enabled || !data) return undefined;
  const row = data.items[0];
  if (!row) return null;
  if (row.customerId === customerId) return undefined;
  return {
    code: row.customerName ?? row.customerCode ?? CUSTOMER_FALLBACK_LABEL,
    href: ADMIN_ROUTES.customers.paymentSchedule(row.customerId),
    waiting: data.totalElements,
  };
}

/** Dư nợ / còn dùng được / quá hạn — dưới `detail(id)`: lưu hạn mức (invalidate `customerKeys.all`) tải lại theo. */
export function useCreditPosition(id: string, enabled = true) {
  return useQuery({
    queryKey: sub(id, "credit-position"),
    queryFn: ({ signal }) => getCreditPosition(id, signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}

/** `null` = chưa có hồ sơ pháp lý. BE cần `customer-legal-profiles:READ`. */
export function useLegalProfile(id: string, enabled = true) {
  return useQuery({
    queryKey: sub(id, "legal-profile"),
    queryFn: ({ signal }) => getLegalProfile(id, signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}

/** Báo giá của khách (bo-30) — dưới `detail(id)`: đổi khách / trạng thái thì tải lại cùng trang. */
export function useCustomerQuotes(params: CustomerDocumentsParams, enabled = true) {
  return useQuery({
    queryKey: [...sub(params.customerId, "quotes"), params.page, params.size] as const,
    queryFn: ({ signal }) => listCustomerQuotes(params, signal),
    enabled,
    placeholderData: keepPreviousData,
    ...QUERY_TIMES.list,
  });
}

/** bo-29: sale liên hệ gần nhất (người gửi báo giá / hợp đồng gần nhất) của các khách trên trang. */
export function useSalesContacts(customerIds: readonly string[], enabled = true) {
  return useQuery({
    queryKey: [...customerKeys.all, "sales-contacts", [...customerIds].sort()] as const,
    queryFn: ({ signal }) => listSalesContacts(customerIds, signal),
    enabled: enabled && customerIds.length > 0,
    placeholderData: keepPreviousData,
    ...QUERY_TIMES.list,
  });
}

/** Người liên hệ của khách (HOP-DONG-API-B §B2) — khoá dưới chi tiết khách nên sửa khách cũng làm mới. */
export const customerContactsKey = (id: string) => sub(id, "contacts");

export function useCustomerContacts(id: string, enabled = true) {
  return useQuery({
    queryKey: customerContactsKey(id),
    queryFn: ({ signal }) => listCustomerContacts(id, signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}
