import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MARGIN_POLICY_PERMISSIONS as P } from "@/constants";
import {
  MARGIN_POLICY_ERRORS as E,
  MARGIN_POLICY_LABELS as L,
} from "@/constants/labels-margin-policy";
import { MARGIN_POLICY_API as A } from "@/constants/margin-policy";

import { MarginPolicyPage } from "..";
import { CUP_PET, CUP_PP, impact, policy, rawChange } from "./fixtures";
import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin/margin-policy",
  useSearchParams: () => new URLSearchParams(),
}));
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const get = {
  [A.policy]: () => policy,
  [A.changes]: () =>
    bePage([
      rawChange({ minBefore: 5, targetBefore: 20, minAfter: 10, targetAfter: 30, note: "Năm mới" }),
    ]),
};
const editor = { extra: [P.viewPage, P.read, P.update] };

describe("chính sách biên", () => {
  it("Kế toán chỉ xem: thấy khung công ty, loại sản phẩm, lịch sử; không nút sửa", async () => {
    mockApi("ACCOUNTANT", { get }, { extra: [P.viewPage, P.read] });
    renderScreen(<MarginPolicyPage />, "ACCOUNTANT");
    expect(await screen.findByText("Ly nhựa PET")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: L.history }));
    expect(await screen.findByText("Năm mới")).toBeInTheDocument();
    expect(screen.getAllByText(L.followsCompany).length).toBeGreaterThan(0);
    expect(screen.getByText(L.readOnly)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.edit })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: `${L.action} Ly nhựa PET` }),
    ).not.toBeInTheDocument();
  });

  it("không READ: trang 403, không gọi API chính sách", async () => {
    const { get: request } = mockApi("SALES_STAFF", { get });
    renderScreen(<MarginPolicyPage />, "SALES_STAFF");
    await screen.findByRole("alert");
    expect(request.mock.calls.some(([url]) => url === A.policy)).toBe(false);
  });

  it("lỗi tải: hiện trạng thái lỗi kèm Thử lại", async () => {
    mockApi(
      "SALES_MANAGER",
      { get: { ...get, [A.policy]: () => Promise.reject(apiError(503, "BACKEND_UNAVAILABLE")) } },
      editor,
    );
    renderScreen(<MarginPolicyPage />, "SALES_MANAGER");
    expect(await screen.findByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });

  it("lịch sử đóng sẵn, mở mới tải; trống thì nói chưa có dữ liệu", async () => {
    const { get: request } = mockApi(
      "SALES_MANAGER",
      { get: { ...get, [A.changes]: () => bePage([]) } },
      editor,
    );
    renderScreen(<MarginPolicyPage />, "SALES_MANAGER");
    const row = await screen.findByRole("button", { name: L.history });
    await screen.findByText("Ly nhựa PET");
    expect(row).toHaveAttribute("aria-expanded", "false");
    expect(request.mock.calls.some(([url]) => url === A.changes)).toBe(false);
    await userEvent.click(row);
    expect(await screen.findByText(L.empty)).toBeInTheDocument();
  });

  it("lọc lịch sử từ URL: gửi lớp và mốc giờ; không khớp thì báo và Bỏ lọc gọi lại không lọc", async () => {
    const { get: request } = mockApi(
      "SALES_MANAGER",
      {
        get: {
          ...get,
          [A.changes]: (params?: unknown) =>
            bePage(
              (params as { layer?: string } | undefined)?.layer
                ? []
                : [rawChange({ note: "Năm mới" })],
            ),
        },
      },
      editor,
    );
    renderScreen(<MarginPolicyPage />, "SALES_MANAGER", "?marginLayer=SKU&marginTo=2026-12-31");
    expect(await screen.findByText(L.noMatch)).toBeInTheDocument();
    const filtered = request.mock.calls.find(([url]) => url === A.changes);
    expect(filtered?.[1]).toMatchObject({
      params: { layer: "SKU", to: "2026-12-31T17:00:00.000Z", page: 0 },
    });
    await userEvent.click(screen.getAllByRole("button", { name: L.clearFilters })[0]!);
    expect(await screen.findByText("Năm mới")).toBeInTheDocument();
    expect(screen.queryByText(L.noMatch)).not.toBeInTheDocument();
  });

  it("đổi giờ bản tin: lưu thẳng, không cần xem tác động", async () => {
    const user = userEvent.setup();
    const { put, post } = mockApi(
      "SALES_MANAGER",
      { get, put: { [A.defaults]: () => policy } },
      editor,
    );
    renderScreen(<MarginPolicyPage />, "SALES_MANAGER");
    await user.click(await screen.findByRole("button", { name: L.edit }));
    const dialog = within(screen.getByRole("dialog"));
    await user.clear(dialog.getByLabelText(L.digest, { exact: false }));
    await user.type(dialog.getByLabelText(L.digest, { exact: false }), "07:30");
    await user.click(dialog.getByRole("button", { name: L.save }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(A.defaults, {
        version: 3,
        minMarkupPercent: 10,
        targetMarkupPercent: 30,
        suggestedPriceStep: 1,
        costValidityDays: 30,
        costExpiryNoticeDays: 7,
        costDigestTime: "07:30",
        costRequestDueHours: 8,
        priceReviewDueHours: 8,
        note: null,
      }),
    );
    expect(post).not.toHaveBeenCalled();
  });

  it("đổi khung: Xem tác động trước, sửa lại thì phải xem lại, rồi mới Lưu", async () => {
    const user = userEvent.setup();
    const { put, post } = mockApi(
      "SALES_MANAGER",
      { get, post: { [A.impact]: () => impact }, put: { [A.defaults]: () => policy } },
      editor,
    );
    renderScreen(<MarginPolicyPage />, "SALES_MANAGER");
    await user.click(await screen.findByRole("button", { name: L.edit }));
    const dialog = within(screen.getByRole("dialog"));
    const target = dialog.getByLabelText(L.target, { exact: false });
    await user.clear(target);
    await user.type(target, "35");
    await user.click(dialog.getByRole("button", { name: L.preview }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(A.impact, {
        layer: "DEFAULT",
        minMarkupPercent: 10,
        targetMarkupPercent: 35,
        suggestedPriceStep: 1,
      }),
    );
    expect(await dialog.findAllByText("BG-2612-0001")).toHaveLength(2);
    expect(dialog.getAllByText("Dưới sàn").length).toBeGreaterThan(0);
    await user.type(target, "1");
    expect(dialog.getByRole("button", { name: L.preview })).toBeInTheDocument();
    await user.clear(target);
    await user.type(target, "35");
    await user.click(dialog.getByRole("button", { name: L.save }));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("xung đột phiên bản và lỗi theo trường hiện trong hộp thoại", async () => {
    const user = userEvent.setup();
    let calls = 0;
    mockApi(
      "SALES_MANAGER",
      {
        get,
        put: {
          [A.defaults]: () => {
            calls += 1;
            throw calls === 1
              ? apiError(409, "OPTIMISTIC_LOCK")
              : apiError(
                  400,
                  "MARGIN_POLICY_INVALID",
                  { costValidityDays: "Hạn quá dài" },
                  "Chính sách biên không hợp lệ",
                );
          },
        },
      },
      editor,
    );
    renderScreen(<MarginPolicyPage />, "SALES_MANAGER");
    await user.click(await screen.findByRole("button", { name: L.edit }));
    const dialog = within(screen.getByRole("dialog"));
    await user.type(dialog.getByLabelText(L.note, { exact: false }), "Thử");
    await user.click(dialog.getByRole("button", { name: L.save }));
    expect(await dialog.findByText(E.OPTIMISTIC_LOCK)).toBeInTheDocument();
    await user.type(dialog.getByLabelText(L.note, { exact: false }), "a");
    await user.click(dialog.getByRole("button", { name: L.save }));
    expect(await dialog.findByText("Hạn quá dài")).toBeInTheDocument();
    expect(dialog.getByText("Chính sách biên không hợp lệ")).toBeInTheDocument();
  });

  it("loại sản phẩm: đặt khung đầu không version, bỏ khung sau khi xem tác động", async () => {
    const user = userEvent.setup();
    const routes = {
      get,
      post: { [A.impact]: () => ({ ...impact, quotes: [] }) },
      put: { [A.productType(CUP_PET)]: () => policy.productTypes[0] },
      delete: { [A.productType(CUP_PP)]: () => null },
    };
    const api = mockApi("SALES_MANAGER", routes, editor);
    renderScreen(<MarginPolicyPage />, "SALES_MANAGER");
    await user.click(await screen.findByRole("button", { name: `${L.action} Ly nhựa PET` }));
    await user.click(await screen.findByRole("button", { name: L.setPair }));
    let dialog = within(screen.getByRole("dialog"));
    await user.click(dialog.getByRole("button", { name: L.preview }));
    expect(await dialog.findByText(L.noMove)).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: L.save }));
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith(A.productType(CUP_PET), {
        version: null,
        minMarkupPercent: 10,
        targetMarkupPercent: 30,
        note: null,
      }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: `${L.action} Ly nhựa PP` }));
    await user.click(await screen.findByRole("button", { name: L.removePair }));
    dialog = within(screen.getByRole("dialog"));
    await user.click(dialog.getByRole("button", { name: L.preview }));
    expect(api.post).toHaveBeenLastCalledWith(A.impact, {
      layer: "PRODUCT_TYPE",
      key: CUP_PP,
      minMarkupPercent: 10,
      targetMarkupPercent: 30,
    });
    await user.click(await dialog.findByRole("button", { name: L.removePair }));
    await waitFor(() =>
      expect(api.delete).toHaveBeenCalledWith(A.productType(CUP_PP), { params: { version: 2 } }),
    );
  });
});
