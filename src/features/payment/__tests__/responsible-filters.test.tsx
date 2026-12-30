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

  it("Kế toán: không gửi cờ, không có công tắc (không phụ trách khách nào)", async () => {
    const api = mockPaymentApi(FINANCE_PROFILE, {
      get: { "/installments": () => bePage([installmentJson()]) },
    });
    renderPaymentScreen(<InstallmentList />, "?view=installments");
    await waitFor(() => expect(tableCalls(api.get.mock.calls, "/installments").length).toBe(1));
    expect(
      paramsOf(tableCalls(api.get.mock.calls, "/installments")[0])?.get("responsibleToMe"),
    ).toBeNull();
    expect(screen.queryByRole("switch", { name: "Khách của tôi" })).toBeNull();
  });
});

/**
 * O3 (chạy thử BE1-BO1): dải "Đợt cần thu" đầu trang phải đếm cùng phạm vi khách với bảng (HOP-DONG-API-1 §E2, B4) —
 * trước đây Sale lọc "Khách của tôi" thấy 3 dòng quá hạn mà ô ghi "Quá hạn 4" (của mọi khách).
 */
describe("RefundList — Khách của tôi (Q-10)", () => {
  it("hồ sơ Kinh doanh: mặc định không gửi cờ (WF05: mở ở tất cả khách); bật thì gửi responsibleToMe=true", async () => {
    const api = mockPaymentApi(SALES_PROFILE, {
      get: { "/refunds": () => bePage([refundJson()]) },
    });
    renderPaymentScreen(<RefundList />);
    await waitFor(() => expect(tableCalls(api.get.mock.calls, "/refunds").length).toBe(1));
    expect(
      paramsOf(tableCalls(api.get.mock.calls, "/refunds")[0])?.get("responsibleToMe"),
    ).toBeNull();
    await userEvent.click(screen.getByRole("switch", { name: "Khách của tôi" }));
    await waitFor(() =>
      expect(
        paramsOf(tableCalls(api.get.mock.calls, "/refunds").at(-1))?.get("responsibleToMe"),
      ).toBe("true"),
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

/** Thanh "Cấu hình / Đặt lại" chỉ hiện khi danh sách lệch mặc định (R6 B1) — ẩn hẳn hoặc nút bị khoá đều là "không có". */
function expectNoReset() {
  const reset = screen.queryByRole("button", { name: "Đặt lại" });
  if (reset) expect(reset).toBeDisabled();
}

describe("Mặc định 'Khách của tôi' của hồ sơ không phải bộ lọc (BO1-4)", () => {
  it("Đợt thanh toán — Sale mở lần đầu (WF02): thấy tất cả, rỗng là 'Chưa có đợt thanh toán', không có Đặt lại, BE không nhận responsibleToMe", async () => {
    const api = mockPaymentApi(SALES_PROFILE, { get: { "/installments": () => bePage([]) } });
    renderPaymentScreen(<InstallmentList />, "?view=installments");
    expect(await screen.findByText("Chưa có đợt thanh toán")).toBeInTheDocument();
    expect(screen.queryByText("Không tìm thấy kết quả")).not.toBeInTheDocument();
    expectNoReset();
    const last = paramsOf(tableCalls(api.get.mock.calls, "/installments").at(-1));
    expect(last?.has("responsibleToMe")).toBe(false);
    expect(last?.has("owing")).toBe(false);
  });

  it("Đợt thanh toán — Sale bật 'Khách của tôi': lệch mặc định nên hiện Đặt lại, Đặt lại → tắt", async () => {
    const api = mockPaymentApi(SALES_PROFILE, {
      get: { "/installments": () => bePage([installmentJson()]) },
    });
    renderPaymentScreen(<InstallmentList />, "?view=installments");
    const last = () =>
      paramsOf(tableCalls(api.get.mock.calls, "/installments").at(-1))?.get("responsibleToMe");
    await waitFor(() => expect(tableCalls(api.get.mock.calls, "/installments").length).toBe(1));
    expect(last()).toBeNull();
    expectNoReset();
    await userEvent.click(screen.getByRole("switch", { name: "Khách của tôi" }));
    await waitFor(() => expect(last()).toBe("true"));
    await userEvent.click(await screen.findByRole("button", { name: "Đặt lại" }));
    // Cùng khoá truy vấn với lúc mở → dùng lại cache, nên kiểm bằng công tắc (suy từ URL)
    await waitFor(() =>
      expect(screen.getByRole("switch", { name: "Khách của tôi" })).toHaveAttribute(
        "aria-checked",
        "false",
      ),
    );
    expectNoReset();
  });

  it("Đợt thanh toán — Kế toán: mặc định tắt, không có Đặt lại; bật (URL) là lệch mặc định, Đặt lại → tắt", async () => {
    const api = mockPaymentApi(FINANCE_PROFILE, {
      get: { "/installments": () => bePage([installmentJson()]) },
    });
    renderPaymentScreen(<InstallmentList />, "?responsibleToMe=true");
    const last = () =>
      paramsOf(tableCalls(api.get.mock.calls, "/installments").at(-1))?.get("responsibleToMe");
    await waitFor(() => expect(last()).toBe("true"));
    await userEvent.click(await screen.findByRole("button", { name: "Đặt lại" }));
    await waitFor(() => expect(last()).toBeNull());
    expectNoReset();
  });

  it("Hoàn tiền — Sale ở mặc định: rỗng là 'Chưa có đơn nào phải hoàn tiền', không có Đặt lại", async () => {
    const api = mockPaymentApi(SALES_PROFILE, { get: { "/refunds": () => bePage([]) } });
    renderPaymentScreen(<RefundList />);
    expect(await screen.findByText("Chưa có đơn nào phải hoàn tiền")).toBeInTheDocument();
    expect(screen.queryByText("Không tìm thấy kết quả")).not.toBeInTheDocument();
    expectNoReset();
    expect(
      paramsOf(tableCalls(api.get.mock.calls, "/refunds").at(-1))?.get("responsibleToMe"),
    ).toBeNull();
  });

  it("Hoàn tiền — Sale bật 'Khách của tôi' (URL): rỗng là 'Không tìm thấy kết quả'; 'Bỏ bộ lọc' → tắt cờ", async () => {
    const api = mockPaymentApi(SALES_PROFILE, { get: { "/refunds": () => bePage([]) } });
    renderPaymentScreen(<RefundList />, "?responsibleToMe=true");
    const last = () =>
      paramsOf(tableCalls(api.get.mock.calls, "/refunds").at(-1))?.get("responsibleToMe");
    await userEvent.click(await screen.findByRole("button", { name: "Bỏ bộ lọc" }));
    await waitFor(() => expect(last()).toBeNull());
    expect(await screen.findByText("Chưa có đơn nào phải hoàn tiền")).toBeInTheDocument();
    expectNoReset();
  });
});
