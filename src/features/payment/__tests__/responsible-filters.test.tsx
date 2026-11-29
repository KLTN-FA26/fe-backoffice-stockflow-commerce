/**
 * Q-9 / Q-10 (HOP-DONG-API-1 §C-Q, §E11): đợt thanh toán và hoàn tiền lọc "Khách của tôi" (`responsibleToMe`) — mặc định
 * bật ở hồ sơ Kinh doanh; link "Nhắc thu" của "Việc của bạn" mở đúng tập nó đếm.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage } from "@/test/api-screen";

import { InstallmentList, RefundList } from "..";
import {
  ACCOUNTANT_GRANTS,
  SALES_GRANTS,
  installmentJson,
  mockPaymentApi,
  refundJson,
  renderPaymentScreen,
} from "../__fixtures__/screen";

import type { PermissionCode } from "@/lib/auth";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

/** Quyền đặc trưng của hồ sơ Kinh doanh (lập báo giá) — bộ quyền thanh toán của Sale cộng marker. */
const SALES_PROFILE: PermissionCode[] = [...SALES_GRANTS, "sales-quotes:CREATE"];
/** ACCOUNTANT_GRANTS đã có `payment-receipts:CREATE` (hồ sơ Kế toán). */
const FINANCE_PROFILE: PermissionCode[] = ACCOUNTANT_GRANTS;

type Call = unknown[];
const paramsOf = (call: Call | undefined) =>
  (call?.[1] as { params: URLSearchParams } | undefined)?.params;
/** Lần gọi của bảng — bỏ các lần đếm `size=1` của dải số liệu đầu trang. */
const tableCalls = (calls: Call[], path: string) =>
  calls.filter((call) => call[0] === path && paramsOf(call)?.get("size") !== "1");

describe("InstallmentList — Khách của tôi (Q-9)", () => {
  it("link 'Đợt đến hạn còn thiếu' của Sale: owing=true + responsibleToMe=true gửi BE", async () => {
    const api = mockPaymentApi(SALES_PROFILE, {
      get: { "/installments": () => bePage([installmentJson()]) },
    });
    renderPaymentScreen(<InstallmentList />, "?owing=true&responsibleToMe=true");
    await waitFor(() => expect(tableCalls(api.get.mock.calls, "/installments").length).toBe(1));
    const params = paramsOf(tableCalls(api.get.mock.calls, "/installments").at(-1));
    expect(params?.get("owing")).toBe("true");
    expect(params?.get("responsibleToMe")).toBe("true");
    expect(screen.getByRole("switch", { name: "Khách của tôi" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("Kế toán: không gửi cờ; bật công tắc thì gửi", async () => {
    const api = mockPaymentApi(FINANCE_PROFILE, {
      get: { "/installments": () => bePage([installmentJson()]) },
    });
    renderPaymentScreen(<InstallmentList />);
    await waitFor(() => expect(tableCalls(api.get.mock.calls, "/installments").length).toBe(1));
    expect(
      paramsOf(tableCalls(api.get.mock.calls, "/installments")[0])?.get("responsibleToMe"),
    ).toBeNull();
    await userEvent.click(screen.getByRole("switch", { name: "Khách của tôi" }));
    await waitFor(() =>
      expect(
        paramsOf(tableCalls(api.get.mock.calls, "/installments").at(-1))?.get("responsibleToMe"),
      ).toBe("true"),
    );
  });
});

describe("RefundList — Khách của tôi (Q-10)", () => {
  it("hồ sơ Kinh doanh: mặc định gửi responsibleToMe=true; tắt thì bỏ", async () => {
    const api = mockPaymentApi(SALES_PROFILE, {
      get: { "/refunds": () => bePage([refundJson()]) },
    });
    renderPaymentScreen(<RefundList />);
    await waitFor(() => expect(tableCalls(api.get.mock.calls, "/refunds").length).toBe(1));
    expect(paramsOf(tableCalls(api.get.mock.calls, "/refunds")[0])?.get("responsibleToMe")).toBe(
      "true",
    );
    await userEvent.click(screen.getByRole("switch", { name: "Khách của tôi" }));
    await waitFor(() =>
      expect(
        paramsOf(tableCalls(api.get.mock.calls, "/refunds").at(-1))?.get("responsibleToMe"),
      ).toBeNull(),
    );
  });

  it("link 'Hồ sơ còn phải hoàn tiền' của Kế toán: outstanding=true, không cờ của tôi", async () => {
    const api = mockPaymentApi(FINANCE_PROFILE, {
      get: { "/refunds": () => bePage([refundJson()]) },
    });
    renderPaymentScreen(<RefundList />, "?outstanding=true");
    await waitFor(() => expect(tableCalls(api.get.mock.calls, "/refunds").length).toBe(1));
    const params = paramsOf(tableCalls(api.get.mock.calls, "/refunds")[0]);
    expect(params?.get("outstanding")).toBe("true");
    expect(params?.get("responsibleToMe")).toBeNull();
  });
});
