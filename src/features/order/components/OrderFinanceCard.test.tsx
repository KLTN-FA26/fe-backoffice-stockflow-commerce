/**
 * Khối "Thanh toán" của đơn đã huỷ có phí (D46/D50, E-BO9): dòng "Bên chịu phí" nêu bên BE ghi (`cancellation.feeBearer`)
 * — Kế toán / Sale đọc được phí giữ lại là của công ty, không phải khách. Không nhập phí (bên chịu vắng) thì không có dòng.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { toOrder } from "../api";
import { apiCancelledOrder } from "../__fixtures__/order";

import { OrderFinanceCard } from "./OrderFinanceCard";

function renderCard(feeBearer: string | null) {
  const order = toOrder({
    ...apiCancelledOrder,
    cancellation: { ...apiCancelledOrder.cancellation, feeBearer },
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <OrderFinanceCard order={order} can={() => false} />
    </QueryClientProvider>,
  );
}

/** Ô giá trị đứng sau nhãn `label`. */
function valueOf(label: string) {
  return screen.getByText(label, { selector: "dt" }).nextElementSibling;
}

describe("OrderFinanceCard — bên chịu phí của lần huỷ (N-4)", () => {
  it("COMPANY → dòng 'Bên chịu phí: Công ty'", () => {
    renderCard("COMPANY");
    expect(valueOf("Bên chịu phí")).toHaveTextContent("Công ty");
  });

  it("CUSTOMER → dòng 'Bên chịu phí: Khách'", () => {
    renderCard("CUSTOMER");
    expect(valueOf("Bên chịu phí")).toHaveTextContent("Khách");
  });

  it("không có bên chịu (huỷ không phí / BE cũ) → không có dòng", () => {
    renderCard(null);
    expect(screen.getByText("Lý do huỷ", { selector: "dt" })).toBeInTheDocument();
    expect(screen.queryByText("Bên chịu phí")).not.toBeInTheDocument();
  });
});
