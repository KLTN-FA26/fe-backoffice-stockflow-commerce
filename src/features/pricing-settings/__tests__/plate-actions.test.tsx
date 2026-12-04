import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";
import { PRICING_API as A } from "@/constants/pricing-settings";

import { PlateFeesPanel } from "../components/PlateFeesPanel";
import { mockApi, renderScreen } from "@/test/api-screen";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});
it("sửa giữ nguyên khoá sản phẩm/màu; xoá phải xác nhận, gửi version mới", async () => {
  const user = userEvent.setup();
  let row = {
    id: "p1",
    productId: null,
    productCode: null,
    productName: null,
    colourCount: 2,
    amount: 300000,
    taxRatePercent: null,
    version: 1,
    updatedAt: "2026-12-03T03:00:00Z",
    updatedByName: "QLKD",
  };
  const { put, delete: remove } = mockApi("SALES_MANAGER", {
    get: { [A.plateFees]: () => [row] },
    put: {
      [A.plateFee(row.id)]: () => {
        row = { ...row, amount: 400000, version: 2 };
        return row;
      },
    },
    delete: { [A.plateFee(row.id)]: () => null },
  });
  renderScreen(<PlateFeesPanel canEdit />, "SALES_MANAGER");
  await user.click(await screen.findByRole("button", { name: L.action, expanded: false }));
  await user.click(screen.getByRole("button", { name: L.edit }));
  const form = within(screen.getByRole("dialog"));
  expect(form.getByLabelText(L.colours)).toBeDisabled();
  const amount = form.getByLabelText(L.amount, { exact: false });
  await user.clear(amount);
  await user.type(amount, "400000");
  await user.click(form.getByRole("button", { name: L.save }));
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(A.plateFee(row.id), {
      version: 1,
      amount: 400000,
      taxRatePercent: null,
      note: "",
    }),
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  await user.click(screen.getByRole("button", { name: L.action, expanded: false }));
  await user.click(screen.getByRole("button", { name: L.remove }));
  expect(remove).not.toHaveBeenCalled();
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: L.remove }));
  await waitFor(() =>
    expect(remove).toHaveBeenCalledWith(A.plateFee(row.id), { params: { version: 2 } }),
  );
});
