/**
 * Mock "cho giao trước" (accounting plan K5) — store in-memory của lần cho phép và cách BE tính khối thanh toán của một
 * đợt giao (`HandoverBlocksService` + `DeliveryBatchService.BatchPayment`, BE #646). Logic thuần, không đăng ký route
 * (route: `mock-routes-handover-grants.ts`; lịch giao: `mock-routes-order-schedule.ts`).
 *
 * Một lần cho phép chỉ bỏ tiền trước giao của CHÍNH đợt giao đó (`liftedByGrant`); tiền khi ký và tiền trước giao không
 * gắn đợt vẫn chặn. Đợt chỉ "cho được" khi mọi khoản đang chặn là tiền trước giao của chính nó (`grantable`).
 */

import { deliveryBatchIdOf, mockInstallments, outstandingOf, statusOf } from "./mock-payment-store";
import { mockBatchIdAt } from "./mock-order-delivery-schedule";

import type { MockInstallment } from "./mock-payment-store";

export interface MockHandoverGrant {
  id: string;
  orderId: string;
  batchId: string;
  reason: string;
  grantedBy: string;
  grantedByName: string | null;
  grantedAt: string;
  revokedBy: string | null;
  revokedByName: string | null;
  revokedAt: string | null;
}

/** Trạng thái đợt giao mà hàng đã rời đi / đã đóng — không cho, không chặn nữa. */
const LEFT_STATES = ["DELIVERED", "CLOSED"];

let grants: MockHandoverGrant[] = [];

export const mockHandoverGrants = (): readonly MockHandoverGrant[] => grants;

/** Lần cho phép còn hiệu lực của một đợt (BE: chỉ mục duy nhất từng phần — nhiều nhất một). */
export const liveHandoverGrant = (orderId: string, batchId: string) =>
  grants.find((g) => g.orderId === orderId && g.batchId === batchId && g.revokedAt === null);

export function addHandoverGrant(grant: MockHandoverGrant): void {
  grants = [grant, ...grants];
}

export function revokeHandoverGrant(
  grant: MockHandoverGrant,
  by: { userId: string; name: string | null },
): MockHandoverGrant {
  Object.assign(grant, {
    revokedBy: by.userId,
    revokedByName: by.name,
    revokedAt: new Date().toISOString(),
  });
  return grant;
}

/**
 * Seed: Sale đã cho đợt 1 của ORD-2026-0013 giao trước rồi huỷ khi khách hứa chuyển khoản — nhật ký có một dòng, còn
 * đợt vẫn "cho được" (chỉ còn tiền trước giao của chính đợt).
 */
export function resetHandoverGrantMockStore(): void {
  grants = [
    {
      id: "6a7d0000-0000-4000-8000-000000000001",
      orderId: "ORD-2026-0013",
      batchId: mockBatchIdAt("ORD-2026-0013", 1),
      reason: "Khách quen, hẹn chuyển khoản trong tuần",
      grantedBy: "USER-SALE-01",
      grantedByName: "Phan Thị Ngọc",
      grantedAt: "2026-11-12T03:00:00Z",
      revokedBy: "USER-SALE-01",
      revokedByName: "Phan Thị Ngọc",
      revokedAt: "2026-11-12T09:30:00Z",
    },
  ];
}

/** BE `InstallmentService.holdsHandoverBack`: tiền khi ký, hoặc trước giao của đợt này / không gắn đợt; chưa huỷ. */
function holdsHandoverBack(i: MockInstallment, batchId: string): boolean {
  if (statusOf(i) === "CANCELLED") return false;
  if (i.milestone === "ON_SIGNING") return true;
  if (i.milestone !== "BEFORE_DELIVERY") return false;
  const tied = deliveryBatchIdOf(i);
  return tied === null || tied === batchId;
}

/** BE `InstallmentService.liftedByGrant`: tiền trước giao gắn ĐÚNG đợt giao này. */
const liftedByGrant = (i: MockInstallment, batchId: string) =>
  i.milestone === "BEFORE_DELIVERY" && deliveryBatchIdOf(i) === batchId;

/**
 * BE `DeliveryBatchService.BatchPayment` của một đợt; null khi đơn không trả theo hợp đồng (không có đợt thanh toán).
 * `withInstallments` false: người xem không có `payment-installments:READ` — chỉ còn số phải thu (BE-2 review S2-4).
 */
export function mockBatchPayment(
  orderId: string,
  batchId: string,
  state: string,
  withInstallments: boolean,
) {
  const ofOrder = mockInstallments().filter((i) => i.orderId === orderId);
  const first = ofOrder[0];
  if (!first) return null;
  const owing = ofOrder
    .filter((i) => holdsHandoverBack(i, batchId) && outstandingOf(i) > 0)
    .sort((a, b) => a.seq - b.seq);
  const grant = liveHandoverGrant(orderId, batchId);
  const due = owing
    .filter((i) => !grant || !liftedByGrant(i, batchId))
    .reduce((sum, i) => sum + outstandingOf(i), 0);
  const open = !LEFT_STATES.includes(state);
  const grantable = owing.length > 0 && owing.every((i) => liftedByGrant(i, batchId));
  return {
    dueBeforeHandover: due,
    currency: first.currency,
    blocksHandover: due > 0 && open,
    installments: withInstallments
      ? owing.map((i) => ({
          installmentId: i.installmentId,
          seq: i.seq,
          milestone: i.milestone,
          deliveryBatchId: deliveryBatchIdOf(i),
          outstanding: outstandingOf(i),
          dueDate: i.dueDate,
          status: statusOf(i),
        }))
      : null,
    handoverGranted: grant !== undefined,
    handoverGrantId: grant?.id ?? null,
    handoverGrantable: grantable && grant === undefined && open,
  };
}

resetHandoverGrantMockStore();
