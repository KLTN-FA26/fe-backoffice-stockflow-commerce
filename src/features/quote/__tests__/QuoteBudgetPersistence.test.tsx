import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import {
  QUOTE_FREIGHT_ERROR_MESSAGES,
  QUOTE_SHIPPING_BUDGET_LABELS,
} from "@/constants/labels-quote-shipping";
import { mockApi } from "@/test/api-screen";
import { QUOTE_DRAFT_PLATE_UNPRICED } from "../__fixtures__/quote-ds02";
import { pickProject } from "./project-picker";
import { replace, renderCreate, saves, pick } from "./quote-delivery-plan.test-support";

describe("Lưu nháp giữ luôn ước tính đã chạy (HOP-DONG-API §1.8): Sale không phải ước tính hai lần", () => {
  const budgets = (api: ReturnType<typeof mockApi>) =>
    api.post.mock.calls
      .filter(([url]) => url === "/quote-shipping-estimates/budget")
      .map(([, body]) => body as Record<string, unknown>);

  async function fillAndEstimate() {
    const api = renderCreate();
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    await pickProject(user);
    await pick("Địa chỉ giao", /Kho A/);
    await pick("Kho dự kiến xuất", /Kho Hồ Chí Minh/);
    await user.type(screen.getByLabelText(/Số thùng/), "60");
    // F3: a line needs its carton price before it saves.
    await user.type(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" }), "1200000");
    await user.click(screen.getByRole("button", { name: QUOTE_SHIPPING_BUDGET_LABELS.run }));
    // Flow audit round 2 B3: prefilled from the fee by distance (8 000), not the vehicle budget (7 334).
    await waitFor(() =>
      expect(screen.getByLabelText("Cước xe / thùng dòng 1")).toHaveValue("8.000"),
    );
    return { api, user };
  }

  it("đầu vào không đổi → sau khi lưu, gọi lại /budget với quoteId của báo giá mới rồi mới mở trang báo giá", async () => {
    const { api, user } = await fillAndEstimate();
    expect(budgets(api)).toHaveLength(1);
    expect(budgets(api)[0]).not.toHaveProperty("quoteId");
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(budgets(api)).toHaveLength(2);
    expect(budgets(api)[1]).toEqual({ ...budgets(api)[0], quoteId: QUOTE_DRAFT_PLATE_UNPRICED.id });
    // The second call ran before the detail page opened.
    const budgetIndex = api.post.mock.calls.findLastIndex(
      ([url]) => url === "/quote-shipping-estimates/budget",
    );
    const order = api.post.mock.invocationCallOrder[budgetIndex] ?? 0;
    expect(order).toBeLessThan(replace.mock.invocationCallOrder[0] ?? 0);
  });

  it("ước tính cũ chặn Lưu và gửi trước request; ước tính lại ngay trong form rồi gửi được", async () => {
    const { api, user } = await fillAndEstimate();
    await user.clear(screen.getByLabelText(/Số thùng/));
    await user.type(screen.getByLabelText(/Số thùng/), "80");
    const send = screen.getByRole("button", { name: /Lưu và gửi/ });
    await user.click(send);
    expect(
      await screen.findByText(QUOTE_FREIGHT_ERROR_MESSAGES.QUOTE_SHIPPING_ESTIMATE_STALE),
    ).toBeVisible();
    expect(saves(api)).toHaveLength(0);
    expect(replace).not.toHaveBeenCalled();
    expect(budgets(api)).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: QUOTE_SHIPPING_BUDGET_LABELS.run }));
    await waitFor(() => expect(budgets(api)).toHaveLength(2));
    await user.click(send);
    await waitFor(() => expect(saves(api)).toHaveLength(1));
  });

  it("đổi số thùng sau khi ước tính → lưu không gọi lại /budget (trang báo giá sẽ nhắc ước tính lại)", async () => {
    const { api, user } = await fillAndEstimate();
    await user.clear(screen.getByLabelText(/Số thùng/));
    await user.type(screen.getByLabelText(/Số thùng/), "80");
    // F3: a line needs its carton price before it saves.
    await user.type(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" }), "1200000");
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(budgets(api)).toHaveLength(1);
  });
});
