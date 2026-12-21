/**
 * Form yêu cầu xin giá sau lần bấm gửi đầu: lỗi theo kịp giá trị đang gõ (sửa xong là hết lỗi, không đợi bấm gửi lại);
 * ô "Số đợt giao" xoá được rồi gõ số mới, không dính chữ số cũ.
 */
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PRICING_REQUEST_FORM_LABELS } from "@/constants/labels-pricing-request-form";
import { renderWithProviders } from "@/test/render";

import { PricingRequestForm } from "../components/form/PricingRequestForm";
import { formFromRequest } from "../selectors";
import { pricingRequest } from "./fixtures";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/admin/sales/pricing-requests/new",
}));

const E = PRICING_REQUEST_FORM_LABELS.errors;

function renderForm({ valid = false } = {}) {
  const onSubmit = vi.fn();
  const base = { ...formFromRequest(pricingRequest()), revisionReason: null };
  const initial = valid
    ? base
    : {
        ...base,
        lines: base.lines.map((line) => ({ ...line, cartons: 0, batchCartons: [0, 0] })),
      };
  renderWithProviders(
    <PricingRequestForm
      initial={initial}
      title="Chốt yêu cầu xin giá"
      submitLabel="Chốt"
      pending={false}
      customerLocked
      onSubmit={onSubmit}
    />,
  );
  return onSubmit;
}

describe("form yêu cầu xin giá — kiểm lại khi gõ", () => {
  it("chưa bấm gửi thì chưa báo lỗi; bấm gửi báo lỗi; gõ số thùng đúng thì lỗi biến mất ngay", async () => {
    const onSubmit = renderForm();
    expect(screen.queryByText(E.cartons)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Chốt" }));
    expect(await screen.findByText(E.cartons)).toBeInTheDocument();
    expect(screen.getByText(E.emptyBatch(1))).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(`${PRICING_REQUEST_FORM_LABELS.col.cartons} LY-12OZ`), {
      target: { value: "21" },
    });
    await waitFor(() => expect(screen.queryByText(E.cartons)).not.toBeInTheDocument());
    expect(screen.queryByText(E.emptyBatch(1))).not.toBeInTheDocument();
  });

  it("xoá số đợt rồi gõ 3 cho ra 3 đợt, không phải 13", async () => {
    const user = userEvent.setup();
    renderForm();
    const field = screen.getByLabelText(new RegExp(PRICING_REQUEST_FORM_LABELS.batchCount));
    await user.clear(field);
    await user.type(field, "3");
    expect(field).toHaveValue(3);
    expect(
      screen.getByRole("columnheader", { name: PRICING_REQUEST_FORM_LABELS.col.batch(3) }),
    ).toBeInTheDocument();
  });

  it("ngày đợt gõ dở: ở lại sau Tab và nói “Nhập đủ…”, không gửi; xoá đi thì gửi được (ngày không bắt buộc)", async () => {
    const user = userEvent.setup();
    const onSubmit = renderForm({ valid: true });
    const field = screen.getByLabelText(PRICING_REQUEST_FORM_LABELS.dateOf(2));
    await user.type(field, "1204");
    await user.tab();
    expect(field).toHaveValue("12/04");
    expect(screen.getByText(/Nhập đủ ngày\/tháng\/năm/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Chốt" }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(field).toHaveValue("12/04");

    await user.clear(field);
    await user.click(screen.getByRole("button", { name: "Chốt" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  });
});
