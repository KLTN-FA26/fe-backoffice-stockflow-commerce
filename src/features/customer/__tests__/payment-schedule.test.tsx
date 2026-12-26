/**
 * HOP-DONG-API-1 §E4, §C-S — lịch thanh toán mặc định trên hồ sơ khách: xem (READ), đề xuất (UPDATE, "Lưu đề xuất"), lưu
 * và duyệt / duyệt (APPROVE), lịch mặc định khi chưa đặt, ba lỗi của BE; gate các thẻ cũ (KE-HOACH §3.5, QUYET-DINH F1).
 */
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { PAYMENT_SCHEDULE_PERMISSIONS } from "@/constants/permissions";
import { apiError, bePage, mockApi, renderScreen, ROLE_PERMISSIONS } from "@/test/api-screen";

import { CreditProfileCard } from "../components/detail/CreditProfileCard";
import { CustomerDetailTabs } from "../components/detail/CustomerDetailTabs";
import { PaymentScheduleCard } from "../components/detail/PaymentScheduleCard";

import type { PermissionCode } from "@/lib/auth";
import type { TestRole } from "@/test/api-screen";
import type { Customer } from "../types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin/customers/c-1",
  useSearchParams: () => new URLSearchParams(),
}));

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => {};
  Element.prototype.hasPointerCapture ??= () => false;
});
afterEach(() => vi.restoreAllMocks());

const CUSTOMER = "c-1";
const PATH = `/customers/${CUSTOMER}/payment-schedule`;
const QUEUE = "/customers/payment-schedules";
const P = PAYMENT_SCHEDULE_PERMISSIONS;
/** Bộ quyền lịch thanh toán sau V20270130000100 (B2): Sale đọc + đề xuất, Kế toán đủ ba, Sales Manager chỉ đọc. */
const GRANTS: Partial<Record<TestRole, PermissionCode[]>> = {
  SALES_STAFF: [P.read, P.update],
  ACCOUNTANT: [P.read, P.update, P.approve],
  SALES_MANAGER: [P.read],
};

const configured = {
  customerId: CUSTOMER,
  configured: true,
  installments: [
    { seq: 1, name: "Cọc", percent: 30, milestone: "ON_SIGNING", dueDays: 0 },
    { seq: 2, name: "Trước giao", percent: 40, milestone: "BEFORE_DELIVERY", dueDays: 0 },
    { seq: 3, name: "Sau giao", percent: 30, milestone: "AFTER_DELIVERY", dueDays: 30 },
  ],
  setBy: "u-1",
  setByName: "Sale An",
  setAt: "2026-11-20T02:00:00Z",
  note: "Theo thoả thuận",
  version: 4,
  paysAfterDelivery: true,
  awaitingApproval: true,
};
const unconfigured = {
  customerId: CUSTOMER,
  configured: false,
  installments: [
    { seq: 1, name: "Thanh toán đủ", percent: 100, milestone: "BEFORE_DELIVERY", dueDays: 0 },
  ],
  // BE: -1 khi chưa ai đặt lịch; gửi lại nguyên như expectedVersion
  version: -1,
  paysAfterDelivery: false,
  awaitingApproval: false,
};

function renderCard(
  role: TestRole,
  routes: Parameters<typeof mockApi>[1] = { get: { [PATH]: () => configured } },
  extra: PermissionCode[] = GRANTS[role] ?? [],
) {
  const api = mockApi(role, routes, { extra });
  renderScreen(<PaymentScheduleCard customerId={CUSTOMER} customerName="Công ty An" />, role);
  return api;
}

describe("Thẻ lịch thanh toán — xem (S-1)", () => {
  it("bảng đợt, tổng 100%, người đặt, phiên bản, 'Chờ Kế toán duyệt', câu 'mẫu cho hợp đồng mới'", async () => {
    renderCard("SALES_MANAGER");
    expect(await screen.findByText("Cọc")).toBeInTheDocument();
    expect(screen.getByText("Sau khi giao")).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
    expect(screen.getByText("Chờ Kế toán duyệt")).toBeInTheDocument();
    expect(screen.getByText(/Mẫu cho hợp đồng mới; không đổi hợp đồng đã ký/)).toBeInTheDocument();
    expect(screen.getByText(/Sale An/)).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    // Sales Manager chỉ đọc (SM mất :UPDATE, KE-HOACH §0 Q4)
    expect(screen.queryByRole("button", { name: /Sửa lịch|Duyệt/ })).toBeNull();
  });

  it("chưa đặt riêng (configured=false) → lịch mặc định của BE, không phải lỗi", async () => {
    renderCard("SALES_STAFF", { get: { [PATH]: () => unconfigured } });
    expect(await screen.findByText("Thanh toán đủ")).toBeInTheDocument();
    expect(screen.getByText(/Khách chưa có lịch riêng/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đặt lịch riêng" })).toBeInTheDocument();
  });

  it("BE bỏ cờ awaitingApproval (đổi tên) → báo lỗi tải, không lặng lẽ mất huy hiệu chờ duyệt", async () => {
    const { awaitingApproval: _dropped, ...renamed } = configured;
    renderCard("SALES_STAFF", { get: { [PATH]: () => renamed } });
    expect(
      await screen.findByText("Không tải được lịch thanh toán của khách."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Cọc")).toBeNull();
  });

  it("chưa đặt riêng: lưu lần đầu gửi lại đúng version BE trả (-1) làm expectedVersion", async () => {
    const api = renderCard("SALES_STAFF", {
      get: { [PATH]: () => unconfigured },
      put: { [PATH]: () => ({ ...unconfigured, configured: true, version: 0 }) },
    });
    await userEvent.click(await screen.findByRole("button", { name: "Đặt lịch riêng" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Lưu đề xuất" }));
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    expect(api.put.mock.calls[0]?.[1]).toMatchObject({ expectedVersion: -1 });
  });

  it("không có customer-payment-schedules:READ → không hiện, không gọi BE", async () => {
    const api = renderCard("WAREHOUSE_MANAGER", { get: { [PATH]: () => configured } }, []);
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(screen.queryByText("Lịch thanh toán mặc định")).toBeNull();
    expect(api.get.mock.calls.some(([url]) => url === PATH)).toBe(false);
  });

  it("lỗi tải → câu lỗi + Thử lại", async () => {
    renderCard("SALES_STAFF", {
      get: {
        [PATH]: () => {
          throw apiError(500, "INTERNAL_ERROR");
        },
      },
    });
    expect(
      await screen.findByText("Không tải được lịch thanh toán của khách."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });
});

async function openDialog() {
  await userEvent.click(await screen.findByRole("button", { name: "Sửa lịch" }));
  return screen.findByRole("dialog");
}

async function askApproval() {
  await userEvent.click(await screen.findByRole("button", { name: "Duyệt" }));
  return screen.findByRole("dialog", { name: "Duyệt lịch thanh toán" });
}

describe("Thẻ lịch thanh toán — đề xuất / duyệt (S-2, S-2b)", () => {
  it("Sale: nút 'Lưu đề xuất', gửi đủ đợt + expectedVersion", async () => {
    const api = renderCard("SALES_STAFF", {
      get: { [PATH]: () => configured },
      put: { [PATH]: () => ({ ...configured, version: 5 }) },
    });
    const dialog = await openDialog();
    expect(within(dialog).queryByRole("button", { name: "Lưu và duyệt" })).toBeNull();
    await userEvent.click(within(dialog).getByRole("button", { name: "Lưu đề xuất" }));
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    expect(api.put.mock.calls[0]?.[1]).toEqual({
      installments: [
        { name: "Cọc", percent: 30, milestone: "ON_SIGNING", dueDays: 0 },
        // BE gửi dueDays = 0 cho đợt không có số ngày (int nguyên thuỷ): giữ nguyên khi lưu lại
        { name: "Trước giao", percent: 40, milestone: "BEFORE_DELIVERY", dueDays: 0 },
        { name: "Sau giao", percent: 30, milestone: "AFTER_DELIVERY", dueDays: 30 },
      ],
      note: "Theo thoả thuận",
      expectedVersion: 4,
    });
  });

  it("tổng khác 100% → báo tại chỗ, không gọi PUT", async () => {
    const api = renderCard("SALES_STAFF", { get: { [PATH]: () => configured }, put: {} });
    const dialog = await openDialog();
    const first = within(dialog).getByLabelText("Tỷ lệ đợt 1 (%)");
    await userEvent.clear(first);
    await userEvent.type(first, "20");
    expect(within(dialog).getByText("Tổng hiện tại: 90%")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Lưu đề xuất" }));
    expect(
      await within(dialog).findByText("Tổng tỷ lệ các đợt phải đúng 100%"),
    ).toBeInTheDocument();
    expect(api.put).not.toHaveBeenCalled();
  });

  it("lỗi của một đợt hiện thành chữ dưới dòng và là mô tả truy cập của ô (aria-describedby trỏ tới phần tử có thật) — BO1-14", async () => {
    const api = renderCard("SALES_STAFF", { get: { [PATH]: () => configured }, put: {} });
    const dialog = await openDialog();
    const name = within(dialog).getByRole("textbox", { name: "Tên đợt 1" });
    await userEvent.clear(name);
    await userEvent.click(within(dialog).getByRole("button", { name: "Lưu đề xuất" }));
    await waitFor(() => expect(name).toHaveAttribute("aria-invalid", "true"));
    expect(name).toHaveAccessibleDescription("Nhập tên đợt");
    const describedBy = name.getAttribute("aria-describedby") ?? "";
    expect(dialog.querySelector(`[id="${describedBy}"]`)).toHaveTextContent("Nhập tên đợt");
    expect(api.put).not.toHaveBeenCalled();
  });

  it.each([
    [
      "CUSTOMER_OWNED_BY_OTHER_SALES",
      apiError(409, "CUSTOMER_OWNED_BY_OTHER_SALES", undefined, "owned", {
        salesOwnerName: "Sale Bình",
      }),
      /Khách do Sale Bình phụ trách/,
    ],
    [
      "PAYMENT_SCHEDULE_NEEDS_CREDIT",
      apiError(409, "PAYMENT_SCHEDULE_NEEDS_CREDIT"),
      /chưa có hạn mức công nợ/,
    ],
    ["OPTIMISTIC_LOCK", apiError(409, "OPTIMISTIC_LOCK"), /vừa được người khác sửa, đã tải lại/],
  ])("lỗi %s → câu tại chỗ trong hộp thoại", async (_code, error, text) => {
    const api = renderCard("SALES_STAFF", {
      get: { [PATH]: () => configured },
      put: {
        [PATH]: () => {
          throw error;
        },
      },
    });
    const dialog = await openDialog();
    const reads = api.get.mock.calls.filter(([url]) => url === PATH).length;
    await userEvent.click(within(dialog).getByRole("button", { name: "Lưu đề xuất" }));
    expect(await within(dialog).findByText(text)).toBeInTheDocument();
    if (_code === "OPTIMISTIC_LOCK")
      await waitFor(() =>
        expect(api.get.mock.calls.filter(([url]) => url === PATH).length).toBeGreaterThan(reads),
      );
  });

  it("Kế toán: 'Lưu và duyệt' trong hộp thoại sửa", async () => {
    renderCard("ACCOUNTANT");
    const dialog = await openDialog();
    expect(within(dialog).getByRole("button", { name: "Lưu và duyệt" })).toBeInTheDocument();
  });

  it("Kế toán bấm 'Duyệt' → hộp nhắc lại khách nào, được trả sau bao nhiêu; xác nhận mới gửi", async () => {
    let schedule: Record<string, unknown> = configured;
    const api = renderCard("ACCOUNTANT", {
      get: { [PATH]: () => schedule },
      post: {
        [`${PATH}/approval`]: () => {
          schedule = { ...configured, awaitingApproval: false, version: 5 };
          return schedule;
        },
      },
    });
    const dialog = await askApproval();
    expect(within(dialog).getByText("Công ty An")).toBeInTheDocument();
    expect(within(dialog).getByText("Trả sau giao 30%, hạn 30 ngày")).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Duyệt" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledWith(`${PATH}/approval`, { expectedVersion: 4 });
    await waitFor(() => expect(screen.queryByRole("button", { name: "Duyệt" })).toBeNull());
  });

  it("đang chờ: Kế toán có lối về hàng chờ, Sale chỉ đọc 'Chờ Kế toán duyệt'", async () => {
    const api = renderCard("ACCOUNTANT");
    expect(await screen.findByRole("link", { name: "Mở hàng chờ" })).toHaveAttribute(
      "href",
      "/admin/payment/payment-schedules?awaitingApproval=true",
    );
    // The next one is only asked for once this one has been dealt with
    expect(api.get.mock.calls.some(([url]) => url === QUEUE)).toBe(false);
    cleanup();
    renderCard("SALES_STAFF");
    expect(await screen.findByText("Chờ Kế toán duyệt")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Mở hàng chờ" })).toBeNull();
  });

  it.each([
    [
      "còn lịch khác",
      [{ customerId: "c-7", customerCode: "KH-0007", customerName: "Bún Bò Cô Ba" }],
      3,
    ],
    ["hết hàng chờ", [], 0],
  ] as const)("duyệt xong, %s", async (_case, items, waiting) => {
    let schedule: Record<string, unknown> = configured;
    const api = renderCard("ACCOUNTANT", {
      get: {
        [PATH]: () => schedule,
        [QUEUE]: () => ({ ...bePage([...items], 0, 1), totalElements: waiting }),
      },
      post: {
        [`${PATH}/approval`]: () => {
          schedule = { ...configured, awaitingApproval: false, version: 5 };
          return schedule;
        },
      },
    });
    const dialog = await askApproval();
    await userEvent.click(within(dialog).getByRole("button", { name: "Duyệt" }));
    expect(await screen.findByText("Đã duyệt lịch thanh toán.")).toBeInTheDocument();
    if (items.length > 0)
      expect(await screen.findByRole("link", { name: /Kế tiếp: Bún Bò Cô Ba/ })).toHaveAttribute(
        "href",
        "/admin/customers/c-7#payment-schedule",
      );
    else expect(await screen.findByText("Hết lịch thanh toán chờ duyệt.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Mở hàng chờ" })).toBeNull();
    const asked = api.get.mock.calls.find(([url]) => url === QUEUE)?.[1] as {
      params: URLSearchParams;
    };
    expect(Object.fromEntries(asked.params)).toEqual({
      awaitingApproval: "true",
      page: "0",
      size: "1",
    });
  });

  it("lịch đã duyệt từ trước, hoặc không cần duyệt → không có dải nào, không gọi hàng chờ", async () => {
    const api = renderCard("ACCOUNTANT", {
      get: { [PATH]: () => ({ ...configured, awaitingApproval: false, paysAfterDelivery: false }) },
    });
    expect(await screen.findByText("Không cần duyệt")).toBeInTheDocument();
    expect(screen.queryByText("Đã duyệt lịch thanh toán.")).toBeNull();
    expect(screen.queryByText("Chờ Kế toán duyệt")).toBeNull();
    expect(api.get.mock.calls.some(([url]) => url === QUEUE)).toBe(false);
  });

  it("'Quay lại' ở hộp duyệt → không gửi gì, lịch vẫn chờ", async () => {
    const api = renderCard("ACCOUNTANT", { get: { [PATH]: () => configured }, post: {} });
    const dialog = await askApproval();
    await userEvent.click(within(dialog).getByRole("button", { name: "Quay lại" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.post).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Duyệt" })).toBeInTheDocument();
  });

  it("BE từ chối vì khách chưa có hạn mức → lý do nằm trong hộp, bấm lại được", async () => {
    renderCard("ACCOUNTANT", {
      get: { [PATH]: () => configured },
      post: {
        [`${PATH}/approval`]: () => {
          throw apiError(409, "PAYMENT_SCHEDULE_NEEDS_CREDIT");
        },
      },
    });
    const dialog = await askApproval();
    await userEvent.click(within(dialog).getByRole("button", { name: "Duyệt" }));
    expect(await within(dialog).findByText(/chưa có hạn mức công nợ/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Duyệt" })).toBeEnabled();
  });

  it("người khác vừa duyệt trước → hộp đóng, lý do đọc được trên thẻ", async () => {
    let schedule: Record<string, unknown> = configured;
    renderCard("ACCOUNTANT", {
      get: { [PATH]: () => schedule },
      post: {
        [`${PATH}/approval`]: () => {
          schedule = { ...configured, awaitingApproval: false, version: 5 };
          throw apiError(409, "OPTIMISTIC_LOCK");
        },
      },
    });
    const dialog = await askApproval();
    await userEvent.click(within(dialog).getByRole("button", { name: "Duyệt" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByText(/vừa được người khác sửa, đã tải lại/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Duyệt" })).toBeNull();
  });

  it("Kế toán: lịch không chờ duyệt → không có nút 'Duyệt'", async () => {
    renderCard("ACCOUNTANT", {
      get: { [PATH]: () => ({ ...configured, awaitingApproval: false }) },
    });
    expect(await screen.findByRole("button", { name: "Sửa lịch" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Duyệt" })).toBeNull();
  });
});

const customer = {
  customerId: CUSTOMER,
  fullName: "Công ty An",
  email: "an@khach.example",
  status: "ACTIVE",
  version: 0,
  createdAt: "2026-11-20T02:00:00Z",
} as Customer;

function renderTabs(role: TestRole, search = "", extra: PermissionCode[] = GRANTS[role] ?? []) {
  const granted = new Set<string>([...ROLE_PERMISSIONS[role], ...extra]);
  mockApi(
    role,
    {
      get: {
        [PATH]: () => configured,
        [`/customers/${CUSTOMER}/legal-profile`]: () => {
          throw apiError(404, "LEGAL_PROFILE_NOT_FOUND");
        },
        [`/customers/${CUSTOMER}/credit-profile`]: () => ({
          customerId: CUSTOMER,
          configured: false,
          currency: "VND",
          version: -1,
        }),
        [`/orders/credit-position/${CUSTOMER}`]: () => ({
          customerId: CUSTOMER,
          exposure: 0,
          currency: "VND",
          hasOverdue: false,
        }),
      },
    },
    { extra },
  );
  renderScreen(
    <CustomerDetailTabs customer={customer} can={(code) => granted.has(code)} />,
    role,
    search,
  );
}

describe("Trang khách — thẻ chứa lịch thanh toán, pháp lý và gate các khối (§E4)", () => {
  it("địa chỉ cũ ?tab=payment-schedule mở tab 'Tiền', lịch nằm trong đó", async () => {
    renderTabs("SALES_STAFF", "?tab=payment-schedule");
    expect(await screen.findByRole("tab", { name: "Tiền" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(await screen.findByText("Cọc")).toBeInTheDocument();
  });

  it("không đọc được lịch, hạn mức → không có tab 'Tiền', mở tab 'Hồ sơ'", async () => {
    renderTabs("WAREHOUSE_MANAGER", "?tab=payment-schedule", []);
    expect(await screen.findByRole("tab", { name: "Hồ sơ" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.queryByRole("tab", { name: "Tiền" })).toBeNull();
  });

  it("Kế toán (đọc được, mất customer-legal-profiles:UPDATE) không có nút nhập pháp lý", async () => {
    // Mọi vai trò back-office giữ `customer-legal-profiles:READ` (B2); bộ fixture của Kế toán không liệt kê nên thêm ở đây
    renderTabs("ACCOUNTANT", "?tab=profile", ["customer-legal-profiles:READ"]);
    expect(await screen.findByText(/Chưa có thông tin pháp lý/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Nhập thông tin pháp lý" })).toBeNull();
  });

  it("Sale (giữ customer-legal-profiles:UPDATE) có nút nhập pháp lý", async () => {
    renderTabs("SALES_STAFF", "?tab=profile");
    expect(
      await screen.findByRole("button", { name: "Nhập thông tin pháp lý" }),
    ).toBeInTheDocument();
  });

  it("chỉ được xem mà mở từ link sửa: không có hộp, vẫn sang được tab khác", async () => {
    renderTabs("ACCOUNTANT", "?legalProfile=edit", [
      ...(GRANTS.ACCOUNTANT ?? []),
      "customer-legal-profiles:READ",
    ]);
    const profile = await screen.findByRole("tab", { name: "Hồ sơ" });
    expect(profile).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(screen.getByRole("tab", { name: "Tiền" }));
    expect(screen.getByRole("tab", { name: "Tiền" })).toHaveAttribute("aria-selected", "true");
  });

  it("link sửa pháp lý mở đúng tab dù không kèm ?tab, hộp sửa bật sẵn", async () => {
    renderTabs("SALES_STAFF", "?legalProfile=edit");
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    // Hộp đang mở nên phần còn lại của trang ẩn với trình đọc màn hình
    expect(screen.getByRole("tab", { name: "Hồ sơ", hidden: true })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
});

describe("Hạn mức công nợ — đề nghị cấp hạn mức (KE-HOACH §3.5)", () => {
  const credit = {
    get: {
      [`/customers/${CUSTOMER}/credit-profile`]: () => ({
        customerId: CUSTOMER,
        configured: false,
        currency: "VND",
        version: -1,
      }),
      [`/orders/credit-position/${CUSTOMER}`]: () => ({
        customerId: CUSTOMER,
        exposure: 0,
        currency: "VND",
        hasOverdue: false,
      }),
    },
  };

  it.each([
    ["SALES_STAFF", true],
    ["SALES_MANAGER", false],
    ["ACCOUNTANT", false],
  ] as const)("%s: lối 'Đề nghị cấp hạn mức' = %s", async (role, shown) => {
    mockApi(role, credit);
    renderScreen(<CreditProfileCard customerId={CUSTOMER} canRead canApprove={false} />, role);
    expect(await screen.findByText("Hạn mức & kỳ hạn công nợ")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: "Đề nghị cấp hạn mức" }) !== null).toBe(shown),
    );
  });
});
