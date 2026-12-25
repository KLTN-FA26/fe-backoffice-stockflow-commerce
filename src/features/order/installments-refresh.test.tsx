/**
 * Phí mới, đợt giao dời ngày, đơn huỷ theo yêu cầu, giao thiếu, ca giao thất bại: số phải thu của đơn đổi theo. Bảng đợt
 * thanh toán ở trang đơn đọc dưới root riêng nên mỗi lệnh này phải tự làm mới nó, không thì bảng giữ số cũ trong khi đầu
 * trang đã nói số mới.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { QUERY_ROOTS } from "@/lib/api/query-roots";

import {
  useApproveCancellationRequest,
  useRejectCancellationRequest,
} from "./cancellation-request-mutations";
import { useCloseLostShipment, useWithdrawFailureDecision } from "./delivery-failure-mutations";
import { useChangeDeliveryWindow } from "./delivery-window-mutations";
import { useEnterAddressSurcharge, useEnterRedeliveryFee } from "./fee-entry-queries";
import { orderKeys } from "./queries";
import { useExecuteShortfallCard } from "./shortfall-card-queries";

import type { ReactNode } from "react";

// Lệnh ghi trả lời gì không quan trọng ở đây: chỉ xem sau đó cái gì phải tải lại
vi.mock("@/lib/api/query-factory", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/query-factory")>();
  const createMutation: typeof actual.createMutation = (_send, options) =>
    actual.createMutation(async () => ({}) as never, options);
  return { ...actual, createMutation };
});

const INSTALLMENTS_KEY = [...QUERY_ROOTS.paymentInstallments, "order", "o-1"] as const;

async function afterWriting(useHook: () => { mutateAsync: (input: never) => Promise<unknown> }) {
  const client = new QueryClient();
  client.setQueryData(INSTALLMENTS_KEY, { cached: true });
  client.setQueryData(orderKeys.detail("o-1"), { cached: true });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(useHook, { wrapper });
  await act(async () => {
    await result.current.mutateAsync({} as never);
  });
  return (key: readonly unknown[]) => client.getQueryState(key)?.isInvalidated ?? false;
}

describe("đợt thanh toán của đơn tải lại sau lệnh đổi số phải thu", () => {
  it.each([
    ["duyệt yêu cầu huỷ của khách", useApproveCancellationRequest],
    ["nhập phí giao lại", useEnterRedeliveryFee],
    ["nhập phụ phí giao", useEnterAddressSurcharge],
    ["dời cửa sổ giao", useChangeDeliveryWindow],
    ["thực hiện hướng xử lý giao thiếu", useExecuteShortfallCard],
    ["rút quyết định của ca giao thất bại", useWithdrawFailureDecision],
    ["chốt chuyến mất hàng", useCloseLostShipment],
  ] as const)("%s", async (_name, useHook) => {
    const refreshed = await afterWriting(() => useHook());
    expect(refreshed(orderKeys.detail("o-1"))).toBe(true);
    expect(refreshed(INSTALLMENTS_KEY)).toBe(true);
  });

  it("từ chối yêu cầu huỷ: đơn vẫn chạy, số phải thu không đổi", async () => {
    const refreshed = await afterWriting(() => useRejectCancellationRequest());
    expect(refreshed(orderKeys.detail("o-1"))).toBe(true);
    expect(refreshed(INSTALLMENTS_KEY)).toBe(false);
  });
});
