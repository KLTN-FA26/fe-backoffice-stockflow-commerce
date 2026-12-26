/**
 * Lịch thanh toán mặc định của khách (HOP-DONG-API-1 §C-S): S-1 `GET`, S-2 `PUT`, S-2b `POST …/approval` trên
 * `/customers/{customerId}/payment-schedule` — chỉ back-office; BE kiểm quyền và người phụ trách (BR-S12).
 */

import { api } from "@/lib/api/client";
import { bePageSchema } from "@/lib/api/page-schema";

import { awaitingScheduleSchema, paymentScheduleDtoSchema } from "./payment-schedule-schemas";

import type { PaymentSchedule, PaymentScheduleValues } from "./types";

const path = (customerId: string) =>
  `/customers/${encodeURIComponent(customerId)}/payment-schedule`;

export async function getPaymentSchedule(
  customerId: string,
  signal?: AbortSignal,
): Promise<PaymentSchedule> {
  const { data } = await api.get<unknown>(path(customerId), { signal });
  return paymentScheduleDtoSchema.parse(data);
}

const awaitingPageSchema = bePageSchema(awaitingScheduleSchema);

/** The schedule the queue shows first among those waiting for accounting, and how many wait. */
export async function getNextAwaitingSchedule(signal?: AbortSignal) {
  const { data } = await api.get<unknown>("/customers/payment-schedules", {
    params: new URLSearchParams({ awaitingApproval: "true", page: "0", size: "1" }),
    signal,
  });
  return awaitingPageSchema.parse(data);
}

export interface SavePaymentScheduleInput {
  customerId: string;
  /** `version` của bản đã mở; lệch → 409 `OPTIMISTIC_LOCK`. */
  expectedVersion: number;
  values: PaymentScheduleValues;
}

/** `SavePaymentScheduleRequest` (không đổi): đợt không có số ngày thì bỏ `dueDays`; ghi chú trống thì bỏ `note`. */
export async function savePaymentSchedule({
  customerId,
  expectedVersion,
  values,
}: SavePaymentScheduleInput): Promise<PaymentSchedule> {
  const note = values.note.trim();
  const body = {
    installments: values.installments.map((line) => ({
      name: line.name.trim(),
      percent: Number(line.percent),
      milestone: line.milestone,
      ...(line.dueDays.trim() === "" ? {} : { dueDays: Number(line.dueDays) }),
    })),
    ...(note ? { note } : {}),
    expectedVersion,
  };
  const { data } = await api.put<unknown>(path(customerId), body);
  return paymentScheduleDtoSchema.parse(data);
}

export interface ApprovePaymentScheduleInput {
  customerId: string;
  expectedVersion: number;
}

export async function approvePaymentSchedule({
  customerId,
  expectedVersion,
}: ApprovePaymentScheduleInput): Promise<PaymentSchedule> {
  const { data } = await api.post<unknown>(`${path(customerId)}/approval`, { expectedVersion });
  return paymentScheduleDtoSchema.parse(data);
}
