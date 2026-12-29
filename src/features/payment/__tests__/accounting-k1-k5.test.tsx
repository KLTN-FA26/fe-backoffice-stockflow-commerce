import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { addDays } from "@/lib/date-range";
import { bePage } from "@/test/api-screen";

import { InstallmentList } from "..";
import { todayInVietnam } from "../input-schemas";
import {
  ACCOUNTANT_GRANTS,
  installmentJson,
  mockPaymentApi,
  renderPaymentScreen,
} from "../__fixtures__/screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

/** BE `HandoverGrantService.GrantView`. */
const grant = (over: Record<string, unknown> = {}) => ({
  id: "g-1",
  orderId: "ord-13",
  orderNumber: "SO-20261108-000013",
  batchId: "batch-1",
  batchSeq: 1,
  batchWindowStart: "2026-12-10",
  batchWindowEnd: "2026-12-14",
  reason: "Khách quen, cam kết trả trong tuần",
  grantedBy: "u-other",
  grantedByName: "Nguyễn Sale",
  grantedAt: "2026-12-01T03:00:00Z",
  revokedBy: null,
  revokedByName: null,
  revokedAt: null,
  live: true,
  ...over,
});

describe("InstallmentList — K1 status wording", () => {
  it("says 'Chờ thu · hạn dd/MM' for a reached installment whose due day is still ahead, and 'Trước giao đợt k' for one with no due day", async () => {
    const ahead = addDays(todayInVietnam(), 5);
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/installments": () =>
          bePage([
            installmentJson({
              installmentId: "inst-a",
              milestone: "AFTER_DELIVERY",
              dueDate: ahead,
            }),
            installmentJson({ installmentId: "inst-b", deliveryBatchSeq: 2, dueDate: undefined }),
          ]),
      },
    });
    renderPaymentScreen(<InstallmentList />, "?view=installments");
    const [, month, day] = ahead.split("-");
    expect(await screen.findByText(`Chờ thu · hạn ${day}/${month}`)).toBeInTheDocument();
    expect(screen.getByText("Trước giao đợt 2")).toBeInTheDocument();
  });

  it("puts Số tiền before Còn phải thu", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: { "/installments": () => bePage([installmentJson()]) },
    });
    renderPaymentScreen(<InstallmentList />, "?view=installments");
    await screen.findAllByText("HD-20261108-000013-1");
    const headers = screen.getAllByRole("columnheader").map((th) => th.textContent ?? "");
    const amount = headers.findIndex((text) => text.includes("Số tiền"));
    const outstanding = headers.findIndex((text) => text.includes("Còn phải thu"));
    expect(amount).toBeGreaterThan(-1);
    expect(amount).toBeLessThan(outstanding);
  });
});

describe("InstallmentList — K5 handover gate badge", () => {
  it("a live grant on the batch shows 'Giao trước · chưa thu' instead of 'Đang chặn bàn giao'", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/installments": () =>
          bePage([
            installmentJson({ installmentId: "inst-a", handoverGrantId: "g-1" }),
            installmentJson({ installmentId: "inst-b", deliveryBatchSeq: 2 }),
          ]),
      },
    });
    renderPaymentScreen(<InstallmentList />, "?view=installments");
    await screen.findAllByText("HD-20261108-000013-1");
    // "Đợt giao" ẩn mặc định (BO-UX-38) — bật lại để thấy cổng bàn giao
    await userEvent.click(screen.getByRole("button", { name: "Chọn cột hiển thị" }));
    await userEvent.click(await screen.findByRole("option", { name: "Đợt giao" }));
    expect(await screen.findByText("Giao trước · chưa thu")).toBeInTheDocument();
    expect(screen.getAllByText("Đang chặn bàn giao")).toHaveLength(1);
    localStorage.clear();
  });
});

describe("InstallmentList — K5 'Cho giao trước' tab", () => {
  it("lists the grants with order number, 'Đợt k (dd/MM–dd/MM)', names and the total, never an id", async () => {
    const api = mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/handover-grants": () => ({
          ...bePage([
            grant(),
            grant({
              id: "g-0",
              grantedByName: "Trần Sale",
              revokedBy: "u-x",
              revokedByName: "Lê Quản lý",
              revokedAt: "2026-11-30T03:00:00Z",
              live: false,
            }),
          ]),
          totalElements: 42,
          totalPages: 3,
          hasNext: true,
        }),
      },
    });
    renderPaymentScreen(<InstallmentList />, "?view=grants");
    expect(await screen.findByRole("tab", { name: "Cho giao trước" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    const rows = await screen.findAllByRole("row");
    const first = rows[1]!;
    expect(await within(first).findByText("SO-20261108-000013")).toBeInTheDocument();
    expect(within(first).getByText("Đợt 1 (10/12–14/12)")).toBeInTheDocument();
    expect(within(first).getByText("Nguyễn Sale")).toBeInTheDocument();
    expect(within(first).getByText("Còn hiệu lực")).toBeInTheDocument();
    expect(within(rows[2]!).getByText(/^Đã huỷ/)).toBeInTheDocument();
    expect(within(rows[2]!).getByText("bởi Lê Quản lý")).toBeInTheDocument();
    expect(screen.getByText(/2 \/ 42/)).toBeInTheDocument();
    expect(screen.queryByText(/u-other|u-x|batch-1|ord-13/)).not.toBeInTheDocument();
    const call = api.get.mock.calls.find(([url]) => url === "/handover-grants");
    expect((call?.[1] as { params: { page: number; size: number } }).params).toEqual({
      page: 0,
      size: 20,
    });
  });

  it("switches from the installments tab to the grants tab", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/installments": () => bePage([installmentJson()]),
        "/handover-grants": () => bePage([]),
      },
    });
    renderPaymentScreen(<InstallmentList />, "?view=installments");
    await screen.findAllByText("HD-20261108-000013-1");
    await userEvent.click(screen.getByRole("tab", { name: "Cho giao trước" }));
    expect(await screen.findByText("Chưa có lần cho giao trước")).toBeInTheDocument();
  });
});
