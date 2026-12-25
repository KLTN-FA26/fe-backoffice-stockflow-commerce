/**
 * Phí của khách do Kế toán nhập — query + mutation (HOP-DONG-API-L6 §D, §E). Key dưới `orderKeys.all`: lệnh của đơn làm
 * mới danh sách; nhập phí làm mới đơn, ca, các đợt thanh toán (phí thành một đợt) và ô đếm trang việc.
 */

import { useQuery } from "@tanstack/react-query";

import { DASHBOARD_QUERY_KEYS } from "@/constants/dashboard";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { createMutation } from "@/lib/api/query-factory";

import {
  enterAddressSurcharge,
  enterRedeliveryFee,
  listAddressSurchargesPending,
  listRedeliveryFeesPending,
} from "./fee-entry-api";
import { ORDER_CHANGE_INVALIDATIONS, orderKeys } from "./queries";

import type { ApiError } from "@/lib/api/error";
import type { DeliveryFailureCase } from "./delivery-failure-schemas";
import type { EnterAddressSurchargeInput, EnterRedeliveryFeeInput } from "./fee-entry-api";
import type { SurchargeView } from "./fee-entry-schemas";

export const feeEntryKeys = {
  redeliveryFees: (limit: number) => [...orderKeys.all, "redelivery-fees-pending", limit] as const,
  addressSurcharges: (limit: number) =>
    [...orderKeys.all, "address-surcharges-pending", limit] as const,
};

export function useRedeliveryFeesPending(limit: number) {
  return useQuery<DeliveryFailureCase[], ApiError>({
    queryKey: feeEntryKeys.redeliveryFees(limit),
    queryFn: ({ signal }) => listRedeliveryFeesPending(limit, signal),
    ...QUERY_TIMES.detail,
  });
}

export function useAddressSurchargesPending(limit: number) {
  return useQuery<SurchargeView[], ApiError>({
    queryKey: feeEntryKeys.addressSurcharges(limit),
    queryFn: ({ signal }) => listAddressSurchargesPending(limit, signal),
    ...QUERY_TIMES.detail,
  });
}

const INVALIDATE = [...ORDER_CHANGE_INVALIDATIONS, [DASHBOARD_QUERY_KEYS.count]] as const;

export const useEnterRedeliveryFee = createMutation<EnterRedeliveryFeeInput, DeliveryFailureCase>(
  enterRedeliveryFee,
  { invalidate: [...INVALIDATE], showErrorToast: false },
);

export const useEnterAddressSurcharge = createMutation<EnterAddressSurchargeInput, SurchargeView>(
  enterAddressSurcharge,
  { invalidate: [...INVALIDATE], showErrorToast: false },
);
