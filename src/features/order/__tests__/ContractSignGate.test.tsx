/**
 * "Ghi nhận đã ký" (Sales records the paper signing): BE `SalesContract.sign` does not look at the sign-by date, so the
 * customer's e-sign flag `canSign` (SENT and not past `signBy`) must not gate it. Only an open supplementary quote / a
 * contract out of step with the amended order blocks it (`requireNoOpenSupplement`), with its reason linked.
 */
import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { contractDraft } from "../__fixtures__/contract";
import { ContractActions } from "../components/contract/ContractActions";
import { salesContractDtoSchema } from "../sales-contract-schemas";

afterEach(() => vi.restoreAllMocks());

function renderSign(canSign: boolean, amendmentBlocked: string | null = null) {
  mockApi("SALES_STAFF");
  const contract = salesContractDtoSchema.parse({ ...contractDraft, status: "SENT", canSign });
  renderScreen(
    <ContractActions
      contract={contract}
      can={() => false}
      actions={["sign"]}
      dialog={null}
      setDialog={vi.fn()}
      onEdit={vi.fn()}
      onSigned={vi.fn()}
      amendmentBlocked={amendmentBlocked}
    />,
    "SALES_STAFF",
  );
  return screen.getByRole("button", { name: "Ghi nhận đã ký" });
}

describe("contract paper signing gate", () => {
  it.each([false, true])(
    "canSign=%s (cờ ký điện tử của khách) không chặn Sale ghi nhận",
    (canSign) => {
      expect(renderSign(canSign)).toBeEnabled();
    },
  );

  it("báo giá bổ sung đang mở → tắt, trỏ tới lý do", () => {
    const button = renderSign(true, "Báo giá bổ sung QT-1-BS1 đang mở");
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("title", "Báo giá bổ sung QT-1-BS1 đang mở");
    expect(button).toHaveAttribute("aria-describedby", "contract-send-blocked");
  });
});
