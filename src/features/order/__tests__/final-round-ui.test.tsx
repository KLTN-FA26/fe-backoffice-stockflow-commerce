import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ORDER_PERMISSIONS, SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";

import { contractDraft, contractOrderDto, contractSent } from "../__fixtures__/contract";
import { mockOrderApiGet, renderOrderScreen } from "../__fixtures__/render";
import { toOrder } from "../api";
import { OrderContractSection } from "../components/contract/OrderContractSection";
import { OrderResolveHoldAction } from "../components/OrderStatusActions";
import { orderDtoSchema } from "../schemas";

import type { PermissionCode } from "@/lib/auth";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const permissions: PermissionCode[] = [
  ORDER_PERMISSIONS.read,
  ORDER_PERMISSIONS.viewPage,
  ...Object.values(SALES_CONTRACT_PERMISSIONS),
];

function contractView(sent: boolean) {
  const dto = { ...contractOrderDto, sourceQuoteId: "base", sourceQuoteNumber: "QT-1" };
  mockOrderApiGet(permissions, {
    [`/orders/${dto.orderId}/contract`]: () => ({
      ...(sent ? contractSent : contractDraft),
      mergeAskPending: true,
      supplementInPreparation: true,
    }),
    // Kế hoạch 2: only the BE's readiness locks "Gửi".
    [`/orders/${dto.orderId}/contract/send-readiness`]: () => ({
      ready: false,
      reasons: [{ code: "MERGE_ASK_PENDING", message: F.mergePending("QT-1") }],
    }),
  });
  renderOrderScreen(
    <OrderContractSection
      order={toOrder(orderDtoSchema.parse(dto))}
      can={(code) => permissions.includes(code)}
    />,
  );
}

describe("contract final-round blockers", () => {
  it("disables send, explains the merge and links to the quote's asks", async () => {
    contractView(false);
    expect(
      await screen.findByRole("button", { name: /Gửi hợp đồng \(còn 1 mục\)/ }),
    ).toBeDisabled();
    expect(screen.getAllByText(F.mergePending("QT-1"))[0]).toBeVisible();
    expect(screen.getByRole("link", { name: F.mergeAsks })).toHaveAttribute(
      "href",
      "/admin/quotes/base#merge-asks",
    );
    expect(screen.getByText(F.supplementPreparing)).toBeVisible();
  });
  it("disables recording a paper signature", async () => {
    contractView(true);
    expect(await screen.findByRole("button", { name: "Ghi nhận đã ký" })).toBeDisabled();
  });
  it("PAYMENT hold with unpaid signing installments explains the disabled release", () => {
    mockOrderApiGet(permissions, {});
    renderOrderScreen(
      <OrderResolveHoldAction
        order={{
          orderId: "o",
          orderNumber: "SO-1",
          holdReason: "PAYMENT",
          signingInstallmentsPaid: false,
        }}
      />,
    );
    expect(screen.getByRole("button", { name: "Gỡ giữ" })).toBeDisabled();
    expect(screen.getByText(F.signingUnpaid)).toBeVisible();
  });
});
