/**
 * Sales take a sent quote back to edit it (flow audit 2026-12-03 §3.3, `POST /quotes/{id}/withdrawal` {version, reason},
 * `sales-quotes:UPDATE`), and the detail shows the quote's design project (§2).
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { toast } from "@/components/shared/Toast";
import { apiError, mockApi, renderScreen } from "@/test/api-screen";
import "@/test/jsdom-popover";

import { QuoteDetail } from "..";
import { CUSTOMER, CUSTOMER_ID, QUOTE_ACCEPTED, QUOTE_ID } from "../__fixtures__/quote-ds02";
import { PROJECT_ID, PROJECT_NAME } from "./project-picker";

import type { TestRole } from "@/test/api-screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const detailUrl = `/quotes/${QUOTE_ID}`;
const SENT = {
  ...QUOTE_ACCEPTED,
  status: "SENT",
  version: 4,
  projectId: PROJECT_ID,
  projectName: PROJECT_NAME,
  lines: QUOTE_ACCEPTED.lines.map((line) => ({
    ...line,
    acceptedCartons: undefined,
    acceptedUnitPrice: undefined,
  })),
};
const MORE = "Thao tác khác với báo giá";
const ACTION = "Thu hồi để sửa";

function renderDetail(quote: unknown, role: TestRole = "SALES_STAFF", withdraw?: () => unknown) {
  const api = mockApi(role, {
    get: { [detailUrl]: () => quote, [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER },
    post: { [`${detailUrl}/withdrawal`]: withdraw ?? (() => quote) },
  });
  renderScreen(<QuoteDetail id={QUOTE_ID} />, role);
  return api;
}

async function openWithdraw() {
  await userEvent.click(await screen.findByRole("button", { name: MORE }));
  await userEvent.click(await screen.findByRole("button", { name: ACTION }));
  return screen.findByRole("dialog");
}

describe("Thu hồi báo giá đã gửi (flow audit §3.3)", () => {
  it("needs a reason, then sends the version shown and the trimmed reason", async () => {
    const api = renderDetail(SENT);
    const dialog = await openWithdraw();
    const confirm = within(dialog).getByRole("button", { name: "Thu hồi báo giá" });
    expect(confirm).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText(/Lý do thu hồi/), "  Sai đơn giá  ");
    await userEvent.click(confirm);
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${detailUrl}/withdrawal`, {
        version: 4,
        reason: "Sai đơn giá",
      }),
    );
  });

  it("a refusal (409 QUOTE_EXPIRED) is shown in Vietnamese", async () => {
    const message = "Báo giá đã hết hạn.";
    renderDetail(SENT, "SALES_STAFF", () => {
      throw apiError(409, "QUOTE_EXPIRED", undefined, message);
    });
    const toastError = vi.spyOn(toast, "error");
    const dialog = await openWithdraw();
    await userEvent.type(within(dialog).getByLabelText(/Lý do thu hồi/), "Đổi giá");
    await userEvent.click(within(dialog).getByRole("button", { name: "Thu hồi báo giá" }));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith(message));
  });

  it("read-only (no sales-quotes:UPDATE): no withdrawal in the menu", async () => {
    renderDetail(SENT, "SALES_MANAGER");
    await screen.findByText(PROJECT_NAME);
    const more = screen.queryByRole("button", { name: MORE });
    if (more) await userEvent.click(more);
    expect(screen.queryByRole("button", { name: ACTION })).toBeNull();
  });

  it("a draft is not withdrawn (only a sent quote)", async () => {
    renderDetail({ ...SENT, status: "DRAFT" });
    await userEvent.click(await screen.findByRole("button", { name: MORE }));
    expect(screen.queryByRole("button", { name: ACTION })).toBeNull();
  });

  it("the withdrawn draft says why it is a draft again", async () => {
    renderDetail({
      ...SENT,
      status: "DRAFT",
      revision: 2,
      revising: true,
      revisionCause: "SALES_WITHDRAWN",
      revisionNote: "Sai đơn giá dòng 1",
    });
    expect(await screen.findByText("Sales đã thu hồi báo giá để sửa (bản 2):")).toBeInTheDocument();
    expect(screen.getByText("Sai đơn giá dòng 1")).toBeInTheDocument();
  });
});

describe("Dự án trên trang báo giá (flow audit §2)", () => {
  it("shows the project's name", async () => {
    renderDetail(SENT);
    const profile = await screen.findByText("Dự án thiết kế");
    expect(profile).toBeInTheDocument();
    expect(screen.getByText(PROJECT_NAME)).toBeInTheDocument();
  });

  it("a legacy quote is labelled so", async () => {
    renderDetail({ ...QUOTE_ACCEPTED, noProject: true });
    expect(await screen.findByText("Báo giá cũ (không dự án)")).toBeInTheDocument();
  });
});
