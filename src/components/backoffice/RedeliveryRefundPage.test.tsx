/** The page joins two features: the list of the orders module, and the customer's bank account of the payment module. */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  CUSTOMER_LEGAL_PROFILE_PERMISSIONS,
  ORDER_PERMISSIONS,
  PAYMENT_REFUND_PERMISSIONS,
} from "@/constants";
import { mockApi, renderScreen } from "@/test/api-screen";

import { RedeliveryRefundPage } from "./RedeliveryRefundPage";

import type { PermissionCode } from "@/lib/auth";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
afterEach(() => vi.restoreAllMocks());

const PROFILE_PATH = "/customers/cust-1/legal-profile";
const RECORDER: PermissionCode[] = [
  ORDER_PERMISSIONS.read,
  PAYMENT_REFUND_PERMISSIONS.read,
  PAYMENT_REFUND_PERMISSIONS.create,
];
const owed = {
  caseId: "c-1",
  orderId: "o-1",
  orderNumber: "SO-1",
  customerId: "cust-1",
  customerName: "Công ty Mộc An",
  shipmentId: "s-1",
  receiptNumber: "RR-1",
  failureReason: "REFUSED",
  status: "REDELIVERED",
  openedAt: "2026-11-20T03:00:00Z",
  redeliveryFeeTotal: 540000,
  redeliveryFeeState: "DROPPED",
  redeliveryFeeRefundOwed: 540000,
};

async function openDialog(permissions: PermissionCode[], profile: () => unknown) {
  const { get } = mockApi(
    "CUSTOMER",
    {
      get: {
        "/orders/delivery-failures/refunds-owed": () => [owed],
        "/orders/o-1": () => ({ customerId: "cust-1", customerName: "Công ty Mộc An" }),
        [PROFILE_PATH]: profile,
      },
    },
    { extra: permissions },
  );
  renderScreen(<RedeliveryRefundPage />, "CUSTOMER");
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Ghi đã hoàn" }));
  return { user, dialog: within(await screen.findByRole("dialog")), get };
}

const READER = [...RECORDER, CUSTOMER_LEGAL_PROFILE_PERMISSIONS.read];

describe("RedeliveryRefundPage", () => {
  it("shows the account to pay into, its number ready to copy", async () => {
    const { dialog } = await openDialog(READER, () => ({
      companyName: "Công ty TNHH Mộc An",
      bankAccount: {
        accountNumber: "0071000123456",
        bankName: "Vietcombank",
        accountHolder: "CONG TY TNHH MOC AN",
      },
    }));
    expect(await dialog.findByText("0071000123456")).toBeInTheDocument();
    expect(dialog.getByText("Vietcombank · CONG TY TNHH MOC AN")).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: /0071000123456/ })).toBeInTheDocument();
  });

  it("an account that could not be read is not called missing, and can be asked for again", async () => {
    let down = true;
    const { user, dialog } = await openDialog(READER, () => {
      if (down) throw new Error("down");
      return { companyName: "Công ty TNHH Mộc An" };
    });
    expect(await dialog.findByText("Không tải được tài khoản của khách.")).toBeInTheDocument();
    expect(dialog.queryByText(/Chưa có tài khoản/)).not.toBeInTheDocument();
    down = false;
    await user.click(dialog.getByRole("button", { name: "Thử lại" }));
    expect(
      await dialog.findByText(/Chưa có tài khoản ngân hàng trong thông tin pháp lý/),
    ).toBeInTheDocument();
  });

  it("without the right to the legal profile the line is not drawn and nothing is asked for", async () => {
    const { dialog, get } = await openDialog(RECORDER, () => ({}));
    expect(dialog.queryByText("Tài khoản nhận")).not.toBeInTheDocument();
    expect(dialog.getByLabelText(/Mã tham chiếu sao kê/)).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === PROFILE_PATH)).toBe(false);
  });
});
