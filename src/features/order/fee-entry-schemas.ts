/**
 * Phí của khách do Kế toán nhập (quyết định chủ dự án 18/12/2026, HOP-DONG-API-L6 §D, §E).
 *
 * - Phí giao lại: danh sách là `DeliveryFailureCaseResponse` (đọc bằng `deliveryFailureCaseSchema`); dòng chờ là quyết
 *   định đang hiệu lực có `feePending`.
 * - Phụ phí đổi địa chỉ: BE `ShippingAddressChanges.SurchargeView`.
 *
 * Số tiền: số nguyên VND ≥ 0, chưa thuế GTGT, tối đa 12 chữ số (BE `@Digits(integer = 12)`). BE kiểm lại.
 */

import { z } from "zod";

import { CUSTOMER_FAULT_FEE_LABELS as L } from "@/constants";

import { orderAddressDtoSchema } from "./order-base-schemas";

import type { DeliveryFailureCase } from "./delivery-failure-schemas";
import type { FailureDecisionEntry } from "./failure-case-schemas";

const DIGITS = /^\d+$/;

/** Ô tiền (chuỗi số của `MoneyInput`) → thông báo lỗi, hoặc null khi hợp lệ. `0` hợp lệ. */
export function feeAmountError(text: string): string | null {
  const value = text.trim();
  if (!value) return L.amountRequired;
  if (!DIGITS.test(value)) return L.amountInvalid;
  if (value.replace(/^0+(?=\d)/, "").length > L.amountMaxDigits) return L.amountInvalid;
  return null;
}

export const surchargeViewSchema = z
  .object({
    changeId: z.string(),
    orderId: z.string(),
    orderNumber: z.string().nullish(),
    changedAt: z.string().nullish(),
    changedBy: z.string().nullish(),
    note: z.string().nullish(),
    previous: orderAddressDtoSchema.nullish(),
    next: orderAddressDtoSchema.nullish(),
    surcharge: z.number().nullish(),
    surchargeTaxRate: z.number().nullish(),
    surchargeTaxAmount: z.number().nullish(),
    feeInstallmentId: z.string().nullish(),
    surchargeEnteredAt: z.string().nullish(),
    surchargeEnteredBy: z.string().nullish(),
    pending: z.boolean().nullish(),
  })
  .transform((dto) => ({
    ...dto,
    orderNumber: dto.orderNumber ?? null,
    changedAt: dto.changedAt ?? null,
    note: dto.note ?? null,
    previous: dto.previous ?? null,
    next: dto.next ?? null,
    surcharge: dto.surcharge ?? null,
    surchargeEnteredAt: dto.surchargeEnteredAt ?? null,
    pending: dto.pending ?? dto.surchargeEnteredAt == null,
  }));

export const surchargeViewListSchema = z.array(surchargeViewSchema);

export type SurchargeView = z.output<typeof surchargeViewSchema>;

/** Dòng "Phí giao lại chờ nhập": ca + quyết định đang hiệu lực còn chờ phí. */
export interface PendingRedeliveryFee {
  failure: DeliveryFailureCase;
  decision: FailureDecisionEntry;
}

/** Mỗi ca BE trả một dòng cho quyết định còn chờ phí (chưa rút); ca không còn quyết định chờ bị bỏ. */
export function pendingRedeliveryFees(
  cases: readonly DeliveryFailureCase[],
): PendingRedeliveryFee[] {
  return cases.flatMap((failure) => {
    const decision = [...failure.decisions]
      .reverse()
      .find((entry) => entry.feePending && entry.withdrawnAt === null);
    return decision ? [{ failure, decision }] : [];
  });
}

/** Địa chỉ thành một dòng: số nhà, xã / phường, tỉnh. Trống → null. */
export function surchargeAddressLine(address: SurchargeView["next"]): string | null {
  if (!address) return null;
  return (
    [address.line1, address.line2, address.wardName, address.provinceName]
      .filter(Boolean)
      .join(", ") || null
  );
}
