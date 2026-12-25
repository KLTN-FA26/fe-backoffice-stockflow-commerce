/**
 * HOP-DONG-API-1 §C-K K-1, §E4 — phạm vi danh sách khách: "Khách của tôi" (`responsibleToMe`) mặc định với hồ sơ Kinh
 * doanh, "Đang lo thay" (`coveredByMe`), "Tất cả"; tham số URL theo tên BE (`salesOwnerState` từ "Việc của bạn").
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PAYMENT_RECEIPT_PERMISSIONS } from "@/constants/payment";
import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { CustomerList } from "../components/CustomerList";

import type { TestRole } from "@/test/api-screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const ROW = {
  customerId: "c-1",
  fullName: "Công ty An",
  email: "an@khach.example",
  status: "ACTIVE",
  version: 0,
  createdAt: "2026-11-20T02:00:00Z",
};

function render(role: TestRole, search = "") {
  const api = mockApi(
    role,
    {
      get: {
        "/customers": () => bePage([ROW]),
        "/orders/sales-contacts": () => [],
        "/orders/credit-positions": () => [],
      },
    },
    // The right that makes a viewer an accountant; the shared role table leaves it out
    { extra: role === "ACCOUNTANT" ? [PAYMENT_RECEIPT_PERMISSIONS.create] : [] },
  );
  renderScreen(<CustomerList />, role, search);
  return api;
}
const calls = (api: ReturnType<typeof mockApi>) =>
  api.get.mock.calls
    .filter(([url]) => url === "/customers")
    .map(([, config]) => Object.fromEntries((config as { params: URLSearchParams }).params));

describe("Danh sách khách — phạm vi (K-1, §E4)", () => {
  it("Sale (hồ sơ Kinh doanh): responsibleToMe=true ngay từ lần gọi đầu; 'Khách của tôi' được chọn", async () => {
    const api = render("SALES_STAFF");
    await screen.findByText("Công ty An");
    expect(calls(api).length).toBeGreaterThan(0);
    for (const call of calls(api)) expect(call.responsibleToMe).toBe("true");
    expect(screen.getByRole("radio", { name: "Khách của tôi" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("Sale chọn 'Đang lo thay' → coveredByMe=true; 'Tất cả' → không lọc (ghi responsibleToMe=false)", async () => {
    const api = render("SALES_STAFF");
    await screen.findByText("Công ty An");
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: "Đang lo thay" }));
    await waitFor(() => expect(calls(api).at(-1)?.coveredByMe).toBe("true"));
    expect(calls(api).at(-1)?.responsibleToMe).toBeUndefined();
    await user.click(screen.getByRole("radio", { name: "Tất cả" }));
    await waitFor(() => expect(calls(api).at(-1)?.coveredByMe).toBeUndefined());
    expect(calls(api).at(-1)?.responsibleToMe).toBeUndefined();
  });

  it("URL responsibleToMe=false thắng mặc định của hồ sơ", async () => {
    const api = render("SALES_STAFF", "?responsibleToMe=false");
    await screen.findByText("Công ty An");
    for (const call of calls(api)) expect(call.responsibleToMe).toBeUndefined();
    expect(screen.getByRole("radio", { name: "Tất cả" })).toHaveAttribute("aria-checked", "true");
  });

  it.each(["ACCOUNTANT", "SALES_MANAGER"] as const)(
    "%s không phụ trách khách nào: thấy tất cả, không có nút chọn phạm vi",
    async (role) => {
      const api = render(role);
      await screen.findByText("Công ty An");
      expect(calls(api)[0]?.responsibleToMe).toBeUndefined();
      expect(screen.queryByRole("radio", { name: "Khách của tôi" })).toBeNull();
    },
  );

  it("link có sẵn phạm vi vẫn hiện nút chọn phạm vi để bỏ được", async () => {
    const api = render("SALES_MANAGER", "?responsibleToMe=true");
    await screen.findByText("Công ty An");
    expect(calls(api)[0]?.responsibleToMe).toBe("true");
    await userEvent.setup().click(screen.getByRole("radio", { name: "Tất cả" }));
    await waitFor(() => expect(calls(api).at(-1)?.responsibleToMe).toBeUndefined());
  });

  it.each(["NEEDS_ASSIGNMENT", "UNASSIGNED"])(
    "Sales Manager mở ?salesOwnerState=%s (liên kết 'Cần phân công') → gửi nguyên văn, không thêm responsibleToMe",
    async (state) => {
      const api = render("SALES_MANAGER", `?salesOwnerState=${state}`);
      await screen.findByText("Công ty An");
      expect(calls(api)[0]).toMatchObject({ salesOwnerState: state });
      expect(calls(api)[0]?.responsibleToMe).toBeUndefined();
    },
  );

  it("Sale mở ?salesOwnerState=UNASSIGNED → lựa chọn trên URL thắng mặc định 'Khách của tôi'", async () => {
    const api = render("SALES_STAFF", "?salesOwnerState=UNASSIGNED");
    await screen.findByText("Công ty An");
    for (const call of calls(api)) {
      expect(call.salesOwnerState).toBe("UNASSIGNED");
      expect(call.responsibleToMe).toBeUndefined();
    }
  });
});
