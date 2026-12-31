/**
 * The contract while its data moves under the page: a reload that fails, an answer that swaps the form for the reading view,
 * a draft that comes back to be changed. Nothing the user reads or has typed goes away by itself, and nothing opens by itself.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { focusManager } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ORDER_PERMISSIONS, SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { CONTRACT_ESIGN_ERRORS, CONTRACT_ESIGN_LABELS } from "@/constants/contract-esign";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import {
  CONTRACT_ORDER_ID,
  contractDraft,
  contractOrderDto,
  contractSent,
} from "../../__fixtures__/contract";
import { contractAction } from "../../__fixtures__/contract-action";
import { ContractSectionScreen } from "../../__fixtures__/contract-section";
import { mockOrderApiGet, renderOrderScreen } from "../../__fixtures__/render";
import { toOrder } from "../../api";
import { orderDtoSchema } from "../../schemas";

import type { PermissionCode } from "@/lib/auth";

const SALES: PermissionCode[] = [
  ORDER_PERMISSIONS.viewPage,
  ORDER_PERMISSIONS.read,
  SALES_CONTRACT_PERMISSIONS.read,
  SALES_CONTRACT_PERMISSIONS.update,
  SALES_CONTRACT_PERMISSIONS.approve,
];
const PATH = `/orders/${CONTRACT_ORDER_ID}/contract`;
const order = toOrder(orderDtoSchema.parse(contractOrderDto));

afterEach(() => vi.restoreAllMocks());

/** The contract the server has now; `answer` changes it, `reload` reads it again as coming back to the window does. */
function renderContract(first: unknown = contractDraft) {
  let current: () => unknown = () => first;
  mockOrderApiGet(SALES, {
    [PATH]: () => current(),
    [`${PATH}/signatures`]: () => ({ customer: null, company: null }),
    [`${PATH}/revisions`]: () => [],
  });
  renderOrderScreen(
    <ContractSectionScreen order={order} can={(code) => SALES.includes(code)}>
      <p>Đợt thanh toán của đơn</p>
    </ContractSectionScreen>,
  );
  return {
    answer: (next: () => unknown) => {
      current = next;
    },
    reload: () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    },
  };
}
const down = () => {
  throw new ApiError(503, "UNAVAILABLE", "Máy chủ đang bận.");
};
const reading = () => screen.findByRole("region", { name: "Các bên" });
const form = () => screen.queryByRole("button", { name: "Lưu hợp đồng" });

describe("a reload that fails", () => {
  it("leaves the contract on the page, says so and offers another try", async () => {
    const server = renderContract(contractSent);
    await reading();
    server.answer(down);
    server.reload();
    const retry = await screen.findByRole("button", { name: "Thử lại" });
    expect(screen.getByRole("region", { name: "Các bên" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Lịch thanh toán" })).toBeInTheDocument();
    expect(screen.getByText("Đợt thanh toán của đơn")).toBeInTheDocument();
    server.answer(() => contractSent);
    await userEvent.click(retry);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Thử lại" })).toBeNull());
  });

  it("leaves the open form, with what is typed in it", async () => {
    const server = renderContract();
    await userEvent.click(await contractAction("Sửa"));
    const samples = await screen.findByLabelText(/In mẫu miễn phí/);
    await userEvent.clear(samples);
    await userEvent.type(samples, "9");
    server.answer(down);
    server.reload();
    expect(await screen.findByRole("button", { name: "Thử lại" })).toBeInTheDocument();
    expect(screen.getByLabelText(/In mẫu miễn phí/)).toHaveValue("9");
  });
});

describe("an answer that swaps the form for the reading view", () => {
  it("sent from the open form: the contract is read, and stays read when the draft comes back", async () => {
    const server = renderContract();
    await userEvent.click(await contractAction("Sửa"));
    vi.spyOn(api, "post").mockImplementation(async () => {
      server.answer(() => contractSent);
      return { data: contractSent };
    });
    await userEvent.click(await screen.findByRole("button", { name: "Gửi hợp đồng" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Gửi hợp đồng" }));
    await reading();
    expect(form()).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    // The customer asked for a change: the draft is Sales' to open, not the page's
    server.answer(() => ({ ...contractDraft, version: 3 }));
    server.reload();
    expect(await contractAction("Sửa")).toBeEnabled();
    expect(form()).toBeNull();
  });

  it("refused because the contract moved on: the dialog keeps the reason over the reading view", async () => {
    const server = renderContract();
    await userEvent.click(await contractAction("Sửa"));
    vi.spyOn(api, "post").mockImplementation(async () => {
      server.answer(() => contractSent);
      throw new ApiError(409, "SALES_CONTRACT_STATUS_INVALID", "English BE sentence.");
    });
    await userEvent.click(await screen.findByRole("button", { name: "Gửi hợp đồng" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Gửi hợp đồng" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("region", { name: "Các bên", hidden: true })).toBeInTheDocument(),
    );
    expect(
      within(screen.getByRole("dialog")).getByText(
        CONTRACT_ESIGN_ERRORS.SALES_CONTRACT_STATUS_INVALID ?? "",
      ),
    ).toBeVisible();
  });

  it("terms refused for the same reason: their dialog keeps it too", async () => {
    const special = { ...contractDraft, termsReview: "NONE", specialTerms: "Điều khoản riêng" };
    const server = renderContract(special);
    await userEvent.click(await contractAction("Sửa"));
    vi.spyOn(api, "request").mockImplementation(async () => {
      server.answer(() => ({ ...special, termsReview: "PENDING", version: 1 }));
      throw new ApiError(409, "OPTIMISTIC_LOCK", "OPTIMISTIC_LOCK");
    });
    const { review } = CONTRACT_ESIGN_LABELS;
    await userEvent.click(await screen.findByRole("button", { name: review }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: review }),
    );
    expect(
      await within(screen.getByRole("dialog")).findByText(
        CONTRACT_ESIGN_ERRORS.OPTIMISTIC_LOCK ?? "",
      ),
    ).toBeVisible();
    expect(screen.getByRole("region", { name: "Các bên", hidden: true })).toBeInTheDocument();
  });
});

describe("the form of a draft", () => {
  it("marks a date it filled in from the customer's wish, until Sales pick another", async () => {
    const [first, second] = contractDraft.deliverySchedule;
    renderContract({
      ...contractDraft,
      suggestedDeliveryDates: ["2099-12-08", "2099-12-20"],
      deliverySchedule: [first, { ...second, windowStart: null, windowEnd: null }],
    });
    await userEvent.click(await contractAction("Sửa"));
    // Only the batch saved without a date: the first one keeps the day Sales gave it
    const filled = await screen.findByLabelText("Hạn giao đợt 2");
    expect(filled).toHaveValue("20/12/2099");
    expect(filled).toHaveAccessibleDescription("Theo khách muốn");
    expect(screen.getAllByText("Theo khách muốn")).toHaveLength(1);
    await userEvent.clear(filled);
    await userEvent.type(filled, "22/12/2099");
    await userEvent.tab();
    expect(screen.queryByText("Theo khách muốn")).toBeNull();
  });

  it("says a wrong figure among the terms aloud", async () => {
    renderContract();
    await userEvent.click(await contractAction("Sửa"));
    const days = await screen.findByLabelText(/Thời hạn khiếu nại/);
    await userEvent.clear(days);
    await userEvent.tab();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(days).toHaveAttribute("aria-invalid", "true");
  });
});
