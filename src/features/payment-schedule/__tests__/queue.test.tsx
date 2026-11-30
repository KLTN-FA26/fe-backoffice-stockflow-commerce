/**
 * HOP-DONG-API-1 §E4, §C-S S-3 — hàng chờ lịch thanh toán của Kế toán: gate APPROVE + READ, tham số BE trên URL, cột,
 * phần trả sau giao, liên kết tab lịch của khách, trạng thái rỗng / lỗi.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PAYMENT_SCHEDULE_PERMISSIONS } from "@/constants/permissions";
import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";

import { PaymentScheduleQueue } from "..";
import { afterDeliveryShare } from "../selectors";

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
const calls = (api: ReturnType<typeof mockApi>) =>
  api.get.mock.calls
    .filter(([url]) => url === URL)
    .map(([, config]) => Object.fromEntries((config as { params: URLSearchParams }).params));

describe("Hàng chờ lịch thanh toán (S-3)", () => {
  it("Kế toán (READ + APPROVE): awaitingApproval=true, cột khách / Sale / người đặt / phần sau giao, mở tab lịch", async () => {
    const api = render("ACCOUNTANT", [P.read, P.update, P.approve]);
    expect(await screen.findByText("Công ty An")).toBeInTheDocument();
    expect(calls(api)[0]).toMatchObject({ awaitingApproval: "true", page: "0" });
    expect(calls(api)[0]?.responsibleToMe).toBeUndefined();
    expect(screen.getByText("KH-0001")).toBeInTheDocument();
    expect(screen.getAllByText("Sale An").length).toBe(2);
    expect(screen.getByText("70%")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mở lịch của khách" })).toHaveAttribute(
      "href",
      "/admin/customers/c-1?tab=payment-schedule",
    );
    await userEvent.click(screen.getByText("Công ty An"));
    expect(push).toHaveBeenCalledWith("/admin/customers/c-1?tab=payment-schedule");
  });

  it("đổi sang 'Đã duyệt / không cần duyệt' → awaitingApproval=false", async () => {
    const api = render("ACCOUNTANT", [P.read, P.approve]);
    await screen.findByText("Công ty An");
    await userEvent.click(screen.getByRole("radio", { name: "Đã duyệt / không cần duyệt" }));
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

  it("rỗng → 'Không có lịch chờ duyệt'", async () => {
    render("ACCOUNTANT", [P.read, P.approve], "", []);
    expect(await screen.findByText("Không có lịch chờ duyệt")).toBeInTheDocument();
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

describe("afterDeliveryShare", () => {
  it("cộng các đợt AFTER_DELIVERY không lệch số lẻ", () => {
    expect(afterDeliveryShare(row.schedule)).toBe(70);
    expect(afterDeliveryShare({ ...row.schedule, installments: [] })).toBe(0);
  });
});
