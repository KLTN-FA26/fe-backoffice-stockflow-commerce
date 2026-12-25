/**
 * Khối "Đơn đã huỷ" (D46/D50, E-BO9): dòng "Bên chịu phí" nêu bên BE ghi (`cancellation.feeBearer`) — Kế toán / Sale đọc
 * được phí giữ lại là của công ty, không phải khách. Không nhập phí (bên chịu vắng) thì không có dòng.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { toOrder } from "../../api";
import { apiCancelledOrder, apiOrder } from "../../__fixtures__/order";

import { OrderCancellationPanel } from "./OrderCancellationPanel";

function renderPanel(cancellation: Record<string, unknown>) {
  const order = toOrder({
    ...apiCancelledOrder,
    cancellation: { ...apiCancelledOrder.cancellation, ...cancellation },
  });
  render(<OrderCancellationPanel order={order} />);
}

/** Ô giá trị đứng sau nhãn `label`. */
function valueOf(label: string) {
  return screen.getByText(label, { selector: "dt" }).nextElementSibling;
}

describe("OrderCancellationPanel — bên chịu phí của lần huỷ (N-4)", () => {
  it.each([
    ["COMPANY", "Công ty"],
    ["CUSTOMER", "Khách"],
  ])("%s → 'Bên chịu phí: %s'", (feeBearer, name) => {
    renderPanel({ feeBearer });
    expect(valueOf("Bên chịu phí")).toHaveTextContent(name);
  });

  it("không có bên chịu (huỷ không phí / BE cũ) → không có dòng", () => {
    renderPanel({ feeBearer: null });
    expect(screen.getByText("Lý do huỷ", { selector: "dt" })).toBeInTheDocument();
    expect(screen.queryByText("Bên chịu phí")).not.toBeInTheDocument();
  });

  it("giữ lại từ tiền đã thu và phí thoả thuận là hai số khác nhau, không cộng (Q2)", () => {
    renderPanel({ retainedAmount: 40_000, feeAmount: 65_000 });
    expect(valueOf("Giữ lại từ tiền đã thu")).toHaveTextContent(/^40\.000/);
    expect(valueOf("Phí thoả thuận")).toHaveTextContent(/^65\.000/);
  });

  it("đơn chưa huỷ → không vẽ khối", () => {
    const { container } = render(<OrderCancellationPanel order={toOrder(apiOrder)} />);
    expect(container).toBeEmptyDOMElement();
  });
});
