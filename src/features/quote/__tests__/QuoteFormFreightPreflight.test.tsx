import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import {
  QUOTE_FREIGHT_ERROR_MESSAGES,
  QUOTE_SHIPPING_BUDGET_LABELS,
} from "@/constants/labels-quote-shipping";
import { mockApi, renderScreen } from "@/test/api-screen";

import { CUSTOMER, CUSTOMER_ID, QUOTE_DRAFT_PLATE_UNPRICED } from "../__fixtures__/quote-ds02";
import { BUDGET_PRICED, FREIGHT_READY } from "../__fixtures__/quote-freight";
import { useQuoteForm } from "../components/form/useQuoteForm";
import { QuoteShippingBudgetBox } from "../components/shipping-estimate/QuoteShippingBudgetBox";
import { quoteDtoSchema } from "../schemas";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, push: vi.fn() }) }));
afterEach(() => {
  vi.restoreAllMocks();
  replace.mockReset();
});

const quote = quoteDtoSchema.parse({ ...QUOTE_DRAFT_PLATE_UNPRICED, ...FREIGHT_READY });

function Harness() {
  const q = useQuoteForm({ quote });
  return (
    <form>
      <input aria-label="Kho" {...q.form.register("originWarehouseId")} />
      <input aria-label="Địa chỉ" {...q.form.register("deliveryAddressId")} />
      <input aria-label="Thùng" {...q.form.register("lines.0.cartons")} />
      <p>{q.formError}</p>
      <QuoteShippingBudgetBox form={q.form} budget={q.budget} />
      <button type="button" onClick={() => void q.submitAndSend()}>
        Lưu và gửi
      </button>
    </form>
  );
}

it.each(["Kho", "Địa chỉ", "Thùng"])(
  "saved estimate becomes stale after changing %s: no save until rerun",
  async (field) => {
    const api = mockApi("SALES_STAFF", {
      get: { [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER },
      post: { "/quote-shipping-estimates/budget": () => BUDGET_PRICED },
    });
    renderScreen(<Harness />, "SALES_STAFF");
    const user = userEvent.setup();
    await screen.findByRole("button", { name: QUOTE_SHIPPING_BUDGET_LABELS.run });
    await user.clear(screen.getByLabelText(field));
    await user.type(
      screen.getByLabelText(field),
      field === "Thùng" ? "80" : "b0000000-0000-4000-8000-000000000002",
    );
    await user.click(screen.getByRole("button", { name: "Lưu và gửi" }));
    expect(
      await screen.findByText(QUOTE_FREIGHT_ERROR_MESSAGES.QUOTE_SHIPPING_ESTIMATE_STALE),
    ).toBeVisible();
    expect(api.post).not.toHaveBeenCalled();
    expect(api.put).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: QUOTE_SHIPPING_BUDGET_LABELS.run }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/quote-shipping-estimates/budget", expect.anything()),
    );
    await user.click(screen.getByRole("button", { name: "Lưu và gửi" }));
    await waitFor(() => expect(api.put).toHaveBeenCalled());
  },
);

it("saved estimate still matching the offer: Lưu và gửi saves without asking for a new run", async () => {
  const api = mockApi("SALES_STAFF", {
    get: { [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER },
    post: { "/quote-shipping-estimates/budget": () => BUDGET_PRICED },
  });
  renderScreen(<Harness />, "SALES_STAFF");
  const user = userEvent.setup();
  await screen.findByRole("button", { name: QUOTE_SHIPPING_BUDGET_LABELS.run });
  await user.click(screen.getByRole("button", { name: "Lưu và gửi" }));
  await waitFor(() => expect(api.put).toHaveBeenCalled());
  expect(screen.queryByText(QUOTE_FREIGHT_ERROR_MESSAGES.QUOTE_SHIPPING_ESTIMATE_STALE)).toBeNull();
  expect(api.post).not.toHaveBeenCalledWith("/quote-shipping-estimates/budget", expect.anything());
});

it("a trial run on other cartons, then the cartons put back: the saved matching estimate still lets it send", async () => {
  const api = mockApi("SALES_STAFF", {
    get: { [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER },
    post: { "/quote-shipping-estimates/budget": () => BUDGET_PRICED },
  });
  renderScreen(<Harness />, "SALES_STAFF");
  const user = userEvent.setup();
  await screen.findByRole("button", { name: QUOTE_SHIPPING_BUDGET_LABELS.run });
  const cartons = screen.getByLabelText("Thùng");
  const saved = (cartons as HTMLInputElement).value;
  await user.clear(cartons);
  await user.type(cartons, "80");
  await user.click(screen.getByRole("button", { name: QUOTE_SHIPPING_BUDGET_LABELS.run }));
  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith("/quote-shipping-estimates/budget", expect.anything()),
  );
  await user.clear(cartons);
  await user.type(cartons, saved);
  await user.click(screen.getByRole("button", { name: "Lưu và gửi" }));
  await waitFor(() => expect(api.put).toHaveBeenCalled());
  expect(screen.queryByText(QUOTE_FREIGHT_ERROR_MESSAGES.QUOTE_SHIPPING_ESTIMATE_STALE)).toBeNull();
});
