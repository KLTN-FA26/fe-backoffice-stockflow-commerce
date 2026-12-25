/**
 * "Thuế suất GTGT" (chủ dự án 21/12/2026): bảng kỳ, nút Sửa / Xoá chỉ ở kỳ sắp tới, thêm kỳ gửi đúng body, lỗi trùng
 * ngày hiện câu ngắn, thiếu quyền đọc thì không gọi API.
 */
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TAX_RATE_PERIOD_PERMISSIONS } from "@/constants/permissions";
import { addDays, todayIso } from "@/lib/date-range";
import { apiError, mockApi, renderScreen } from "@/test/api-screen";
import { clickRowAction } from "@/test/ui-actions";

import { TaxRatePeriodList } from "./TaxRatePeriodList";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
afterEach(() => vi.restoreAllMocks());

const PATH = "/tax-rate-periods";
const ALL = Object.values(TAX_RATE_PERIOD_PERMISSIONS);
const from = addDays(todayIso(), 40);
const to = addDays(todayIso(), 70);
const typed = (iso: string) => iso.split("-").reverse().join("");

const view = () => ({
  classes: [
    { taxClass: "EXEMPT", rate: 0 },
    { taxClass: "REDUCED", rate: 5 },
    { taxClass: "STANDARD", rate: 10 },
  ],
  periods: [
    {
      id: "p-old",
      taxClass: "STANDARD",
      rate: 8,
      validFrom: "2025-07-01",
      validTo: "2026-12-31",
      note: "NĐ 174/2025",
      state: "CURRENT",
    },
    {
      id: "p-next",
      taxClass: "STANDARD",
      rate: 8,
      validFrom: from,
      validTo: to,
      note: null,
      state: "UPCOMING",
    },
  ],
});

async function render(extra: readonly string[] = ALL, routes: Parameters<typeof mockApi>[1] = {}) {
  const spies = mockApi(
    "ACCOUNTANT",
    { ...routes, get: { [PATH]: () => view(), ...routes.get } },
    { extra: extra as never },
  );
  await act(async () => {
    renderScreen(<TaxRatePeriodList />, "ACCOUNTANT");
  });
  return spies;
}

describe("TaxRatePeriodList", () => {
  it("hiện kỳ và thuế suất gốc; Sửa / Xoá chỉ ở kỳ sắp tới", async () => {
    await render();
    expect(await screen.findByText("Đang áp dụng")).toBeInTheDocument();
    expect(screen.getByText("Sắp tới")).toBeInTheDocument();
    expect(screen.getByText(/Tiêu chuẩn 10%/)).toBeInTheDocument();
    // Only the coming period has a menu at all
    await userEvent.click(screen.getByRole("button", { name: /^Thao tác với kỳ Tiêu chuẩn từ/ }));
    expect(screen.getByRole("button", { name: "Sửa" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xoá" })).toBeInTheDocument();
  });

  it("thêm kỳ: gửi nhóm, thuế suất, từ / đến ngày", async () => {
    const { post } = await render(ALL, {
      post: { [PATH]: (_p, body) => ({ ...(body as object), id: "p-new", state: "UPCOMING" }) },
    });
    const user = userEvent.setup();
    const create = await screen.findByRole("button", { name: "Tạo mới kỳ thuế suất" });
    expect(document.getElementById("header-actions")).toContainElement(create);
    await user.click(create);
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/Thuế suất/), "8");
    await user.type(
      within(dialog).getByRole("textbox", { name: /Từ ngày/ }),
      typed(addDays(to, 1)),
    );
    await user.type(
      within(dialog).getByRole("textbox", { name: /Đến ngày/ }),
      typed(addDays(to, 30)),
    );
    await user.click(within(dialog).getByRole("button", { name: "Lưu" }));
    await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]?.[0]).toBe(PATH);
    expect(post.mock.calls[0]?.[1]).toEqual({
      taxClass: "STANDARD",
      rate: 8,
      validFrom: addDays(to, 1),
      validTo: addDays(to, 30),
      note: null,
    });
  });

  it("trùng ngày (409) → câu ngắn, hộp thoại giữ nguyên", async () => {
    await render(ALL, {
      put: {
        [`${PATH}/p-next`]: () => {
          throw apiError(409, "TAX_RATE_PERIOD_OVERLAP");
        },
      },
    });
    const user = userEvent.setup();
    await screen.findByText("Sắp tới");
    await clickRowAction(user, "Sửa");
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Lưu" }));
    expect(await within(dialog).findByText("Trùng ngày với kỳ khác")).toBeInTheDocument();
    // The overlap is about the days: the two dates are marked, never the rate the refusal does not name
    const from = within(dialog).getByRole("textbox", { name: /Từ ngày/ });
    expect(from).toHaveAttribute("aria-invalid", "true");
    expect(within(dialog).getByRole("textbox", { name: /Đến ngày/ })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(within(dialog).getByLabelText(/Thuế suất/)).not.toHaveAttribute("aria-invalid");
    // Changing a day clears the refusal and the marks
    await user.clear(from);
    expect(within(dialog).queryByText("Trùng ngày với kỳ khác")).toBeNull();
  });

  it("chỉ có quyền đọc: không có nút Tạo mới / Sửa / Xoá", async () => {
    await render([TAX_RATE_PERIOD_PERMISSIONS.read]);
    expect(await screen.findByText("Sắp tới")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tạo mới kỳ thuế suất" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Thao tác với kỳ/ })).not.toBeInTheDocument();
  });

  it("không có quyền đọc: không gọi API", async () => {
    const { get } = await render([]);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === PATH)).toBe(false);
  });
});
