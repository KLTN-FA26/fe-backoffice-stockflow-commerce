/**
 * HOP-DONG-API-1 §E4, §C-S S-3 — hàng chờ lịch thanh toán của Kế toán: gate APPROVE + READ, tham số BE trên URL, cột,
 * phần trả sau giao, liên kết tab lịch của khách, trạng thái rỗng / lỗi.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PAYMENT_SCHEDULE_PERMISSIONS } from "@/constants/permissions";
import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";

import { PaymentScheduleQueue } from "..";
import { scheduleApproval } from "../selectors";

import type { PermissionCode } from "@/lib/auth";
import type { TestRole } from "@/test/api-screen";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => "/admin/payment/payment-schedules",
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
  localStorage.clear();
});

const URL = "/customers/payment-schedules";
const P = PAYMENT_SCHEDULE_PERMISSIONS;
const row = {
  customerId: "c-1",
  customerCode: "KH-0001",
  customerName: "Công ty An",
  salesOwnerId: "s-1",
  salesOwnerName: "Sale An",
  schedule: {
    customerId: "c-1",
    configured: true,
    installments: [
      { seq: 1, name: "Cọc", percent: 30, milestone: "ON_SIGNING", dueDays: 0 },
      { seq: 2, name: "Sau giao 1", percent: 33.33, milestone: "AFTER_DELIVERY", dueDays: 15 },
      { seq: 3, name: "Sau giao 2", percent: 36.67, milestone: "AFTER_DELIVERY", dueDays: 30 },
    ],
    setByName: "Sale An",
    setAt: "2026-11-20T02:00:00Z",
    version: 3,
    paysAfterDelivery: true,
    awaitingApproval: true,
  },
};

function render(role: TestRole, extra: PermissionCode[], search = "", rows: unknown[] = [row]) {
  const api = mockApi(role, { get: { [URL]: () => bePage(rows) } }, { extra });
  renderScreen(<PaymentScheduleQueue />, role, search);
  return api;
}
const SCHEDULE = "/admin/customers/c-1#payment-schedule";
const calls = (api: ReturnType<typeof mockApi>) =>
  api.get.mock.calls
    .filter(([url]) => url === URL)
    .map(([, config]) => Object.fromEntries((config as { params: URLSearchParams }).params));

describe("Hàng chờ lịch thanh toán (S-3)", () => {
  it("Kế toán (READ + APPROVE): mở ra là tab 'Tất cả' (không gửi awaitingApproval), cột khách / Sale / người đặt / phần sau giao, mở tab lịch", async () => {
    const api = render("ACCOUNTANT", [P.read, P.update, P.approve]);
    expect(await screen.findByText("Công ty An")).toBeInTheDocument();
    expect(calls(api)[0]).toMatchObject({ page: "0" });
    expect(calls(api)[0]?.awaitingApproval).toBeUndefined();
    expect(calls(api)[0]?.responsibleToMe).toBeUndefined();
    const tabs = screen.getAllByRole("tab").map((tab) => tab.textContent);
    expect(tabs).toEqual(["Tất cả", "Chờ duyệt", "Đã duyệt / không cần duyệt"]);
    expect(screen.getByRole("tab", { name: "Tất cả" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("KH-0001")).toBeInTheDocument();
    expect(screen.getAllByText("Sale An").length).toBe(2);
    expect(screen.getByText("70%")).toBeInTheDocument();
    expect(screen.getByText("hạn 15 đến 30 ngày")).toBeInTheDocument();
    // Tên khách là chính dòng đó: bấm tên hay bấm dòng đều mở lịch của khách
    expect(screen.getByRole("link", { name: "Công ty An" })).toHaveAttribute("href", SCHEDULE);
    await userEvent.click(screen.getByText("KH-0001"));
    expect(push).toHaveBeenCalledWith(SCHEDULE);
  });

  it("đổi tab: 'Chờ duyệt' → awaitingApproval=true, 'Tất cả' → bỏ tham số, 'Đã duyệt / không cần duyệt' → false", async () => {
    const api = render("ACCOUNTANT", [P.read, P.approve]);
    await screen.findByText("Công ty An");
    await userEvent.click(screen.getByRole("tab", { name: "Chờ duyệt" }));
    await waitFor(() => expect(calls(api).at(-1)?.awaitingApproval).toBe("true"));
    // Quay lại "Tất cả" là trang đã có trong bộ nhớ đệm nên không gọi BE lại: tab chọn là bằng chứng
    await userEvent.click(screen.getByRole("tab", { name: "Tất cả" }));
    await waitFor(() =>
      expect(screen.getByRole("tab", { name: "Tất cả" })).toHaveAttribute("aria-selected", "true"),
    );
    expect(calls(api).every((call) => call.awaitingApproval !== "false")).toBe(true);
  });

  it("liên kết 'Việc của bạn' ?awaitingApproval=true mở tab 'Chờ duyệt'", async () => {
    const api = render("ACCOUNTANT", [P.read, P.approve], "?awaitingApproval=true");
    await screen.findByText("Công ty An");
    expect(calls(api)[0]).toMatchObject({ awaitingApproval: "true" });
    expect(screen.getByRole("tab", { name: "Chờ duyệt" })).toHaveAttribute("aria-selected", "true");
  });

  it("đổi sang 'Đã duyệt / không cần duyệt' → awaitingApproval=false", async () => {
    const api = render("ACCOUNTANT", [P.read, P.approve]);
    await screen.findByText("Công ty An");
    await userEvent.click(screen.getByRole("tab", { name: "Đã duyệt / không cần duyệt" }));
    await waitFor(() => expect(calls(api).at(-1)?.awaitingApproval).toBe("false"));
  });

  it("tham số URL cùng tên BE (awaitingApproval, responsibleToMe) được gửi nguyên văn", async () => {
    const api = render(
      "ACCOUNTANT",
      [P.read, P.approve],
      "?awaitingApproval=false&responsibleToMe=true",
    );
    await screen.findByText("Công ty An");
    expect(calls(api)[0]).toMatchObject({ awaitingApproval: "false", responsibleToMe: "true" });
  });

  it("rỗng: mỗi tab có chữ riêng ('Tất cả', 'Chờ duyệt', 'Đã duyệt / không cần duyệt')", async () => {
    render("ACCOUNTANT", [P.read, P.approve], "", []);
    expect(await screen.findByText("Chưa có lịch thanh toán")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Chờ duyệt" }));
    expect(await screen.findByText("Không có lịch chờ duyệt")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Đã duyệt / không cần duyệt" }));
    expect(await screen.findByText("Chưa có lịch đã duyệt")).toBeInTheDocument();
  });

  it("dòng thiếu trường BE luôn gửi (schedule.awaitingApproval) → lỗi tải, không hiện dòng sai", async () => {
    const { awaitingApproval: _dropped, ...schedule } = row.schedule;
    render("ACCOUNTANT", [P.read, P.approve], "", [{ ...row, schedule }]);
    expect(await screen.findByRole("button", { name: /Thử lại/ })).toBeInTheDocument();
    expect(screen.queryByText("Công ty An")).toBeNull();
  });

  it("lỗi tải → Thử lại", async () => {
    mockApi(
      "ACCOUNTANT",
      {
        get: {
          [URL]: () => {
            throw apiError(500, "INTERNAL_ERROR");
          },
        },
      },
      { extra: [P.read, P.approve] },
    );
    renderScreen(<PaymentScheduleQueue />, "ACCOUNTANT");
    expect(await screen.findByRole("button", { name: /Thử lại/ })).toBeInTheDocument();
  });

  it.each([
    ["SALES_STAFF", [P.read, P.update]],
    ["SALES_MANAGER", [P.read]],
    ["WAREHOUSE_MANAGER", []],
  ] as const)("%s (không có APPROVE): trang bị chặn, không gọi BE", async (role, extra) => {
    const api = render(role, [...extra]);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(calls(api)).toHaveLength(0);
  });
});

describe("Trạng thái và dư nợ trên từng dòng (KT-23)", () => {
  const CREDIT = "/orders/credit-positions";
  const position = {
    customerId: "c-1",
    creditLimit: 200000000,
    creditTermDays: 30,
    exposure: 120000000,
    availableCredit: 80000000,
    currency: "VND",
    hasOverdue: true,
    overdueAmount: 15000000,
  };
  const approved = {
    ...row,
    customerId: "c-2",
    customerCode: "KH-0002",
    customerName: "Công ty Bình",
    schedule: {
      ...row.schedule,
      customerId: "c-2",
      awaitingApproval: false,
      approvedByName: "Kế toán Bình",
      approvedAt: "2026-11-21T02:00:00Z",
    },
  };
  const prepaid = {
    ...row,
    customerId: "c-3",
    customerCode: "KH-0003",
    customerName: "Công ty Cường",
    schedule: {
      ...row.schedule,
      customerId: "c-3",
      installments: [
        { seq: 1, name: "Trả đủ", percent: 100, milestone: "BEFORE_DELIVERY", dueDays: 0 },
      ],
      paysAfterDelivery: false,
      awaitingApproval: false,
    },
  };
  const rowOf = async (name: string) =>
    (await screen.findByText(name)).closest("tr") as HTMLElement;

  function open(credit: () => unknown, extra: PermissionCode[] = [P.read, P.approve]) {
    const api = mockApi(
      "ACCOUNTANT",
      { get: { [URL]: () => bePage([row, approved, prepaid]), [CREDIT]: credit } },
      { extra },
    );
    renderScreen(<PaymentScheduleQueue />, "ACCOUNTANT");
    return api;
  }

  it("nói rõ chờ duyệt, đã duyệt (ai, ngày nào) hay không cần duyệt", async () => {
    open(() => []);
    expect(within(await rowOf("Công ty An")).getByText("Chờ duyệt")).toBeInTheDocument();
    const second = within(await rowOf("Công ty Bình"));
    expect(second.getByText("Đã duyệt")).toBeInTheDocument();
    expect(second.getByText("Kế toán Bình · 21/11/2026")).toBeInTheDocument();
    const third = within(await rowOf("Công ty Cường"));
    expect(third.getByText("Không cần duyệt")).toBeInTheDocument();
    expect(third.getByText("0%")).toBeInTheDocument();
    expect(third.queryByText(/^hạn/)).toBeNull();
  });

  it("hạn mức, dư nợ, quá hạn của mọi khách trên trang bằng một lần gọi", async () => {
    const api = open(() => [position]);
    const first = within(await rowOf("Công ty An"));
    expect(await first.findByText(/200\.000\.000/)).toBeInTheDocument();
    expect(first.getByText(/Dư nợ 120\.000\.000/)).toBeInTheDocument();
    expect(first.getByText(/Quá hạn 15\.000\.000/)).toHaveClass("text-danger");
    const reads = api.get.mock.calls.filter(([url]) => url === CREDIT);
    expect(reads).toHaveLength(1);
    expect((reads[0]?.[1] as { params: URLSearchParams }).params.get("customerIds")).toBe(
      "c-1,c-2,c-3",
    );
  });

  it("BE không cho đọc hạn mức → không có cột, hàng chờ vẫn dùng được", async () => {
    open(() => {
      throw apiError(403, "ACCESS_DENIED");
    });
    await rowOf("Công ty An");
    await waitFor(() =>
      expect(screen.queryByRole("columnheader", { name: "Hạn mức / dư nợ" })).toBeNull(),
    );
    expect(screen.getByRole("columnheader", { name: "Trạng thái" })).toBeInTheDocument();
  });
});

describe("scheduleApproval (18 BR-03)", () => {
  it("chỉ lịch có phần trả sau giao mới cần duyệt", () => {
    expect(scheduleApproval(row.schedule)).toBe("awaiting");
    expect(scheduleApproval({ ...row.schedule, awaitingApproval: false })).toBe("approved");
    expect(
      scheduleApproval({ ...row.schedule, awaitingApproval: false, paysAfterDelivery: false }),
    ).toBe("notNeeded");
  });
});
