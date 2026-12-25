/**
 * Trang công nợ của một khách: "Đối chiếu công nợ" (trước chỉ có trong menu của dòng ở danh sách) có ngay trên trang, cho
 * đúng ai tải được biên bản.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import {
  ACCOUNTANT_FINANCE,
  INSTALLMENT_ROW,
  RECEIVABLE_ROW,
  bePageOf,
} from "@/features/reporting/__tests__/finance-fixtures";
import { mockApi, renderScreen } from "@/test/api-screen";

import { CustomerDebtPage } from "./CustomerDebtPage";

import type { PermissionCode } from "@/lib/auth";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

afterEach(() => vi.restoreAllMocks());

async function open(extra: PermissionCode[]) {
  mockApi(
    "CUSTOMER",
    {
      get: {
        "/reports/receivables": () => ({ rows: bePageOf([RECEIVABLE_ROW]) }),
        "/reports/finance/installments": () => ({
          rows: bePageOf([INSTALLMENT_ROW]),
          totals: { amount: 100_000_000, items: 1, customers: 1 },
        }),
        "/payment-receipts": () => bePageOf([]),
      },
    },
    { extra: [...ACCOUNTANT_FINANCE, ...extra] },
  );
  renderScreen(<CustomerDebtPage customerId="c-1" />, "CUSTOMER");
  await screen.findByRole("heading", { name: RECEIVABLE_ROW.customerName });
}

/** Việc nằm thẳng trên đầu trang hoặc trong menu của nút chính, tuỳ người xem có bao nhiêu việc. */
async function openMenu() {
  const more = screen.queryByRole("button", { name: "Thao tác khác với công nợ của khách" });
  if (more) await userEvent.click(more);
}

describe("CustomerDebtPage — đối chiếu công nợ", () => {
  it("đọc được đợt thanh toán → có 'Đối chiếu công nợ', hộp chọn kỳ nêu tên khách", async () => {
    await open([PAYMENT_INSTALLMENT_PERMISSIONS.read]);
    await openMenu();
    await userEvent.click(await screen.findByRole("button", { name: "Đối chiếu công nợ" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(new RegExp(RECEIVABLE_ROW.customerName))).toBeInTheDocument();
    expect(within(dialog).getByRole("textbox", { name: /Từ/ })).toBeInTheDocument();
  });

  it("không đọc được đợt thanh toán → không có nút", async () => {
    await open([]);
    await openMenu();
    expect(screen.queryByRole("button", { name: "Đối chiếu công nợ" })).toBeNull();
  });
});
