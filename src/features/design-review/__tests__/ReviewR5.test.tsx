import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { toast } from "@/components/shared/Toast";
import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { DesignReviewDetail } from "..";
import { pictureOnly } from "./artwork-slot";
import {
  ARTIFACTS,
  CUSTOMER,
  CUSTOMER_ID,
  DESIGN_ID,
  fillCustomerSku,
  PENDING_DESIGN,
  plateOptionsRoute,
  platesShown,
  skuCheckRoute,
  TYPED_SKU,
} from "./fixtures";

import type { RouteTable } from "@/test/api-screen";

// jsdom has no ResizeObserver, which Radix Checkbox uses once ticked.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
});

const detailUrl = `/designs/${DESIGN_ID}`;
const reviewUrl = `${detailUrl}/reviews`;
const PREFLIGHT = `${detailUrl}/artifacts/0a000000-0000-7000-8000-000000000004/preflight`;

function routes(extra: RouteTable = {}): RouteTable {
  return {
    [detailUrl]: () => PENDING_DESIGN,
    [`${detailUrl}/artifacts`]: () => ARTIFACTS,
    [`${detailUrl}/history`]: () => bePage([]),
    [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
    ...skuCheckRoute(DESIGN_ID),
    ...plateOptionsRoute(DESIGN_ID),
    ...extra,
  };
}

function open(get: RouteTable, post: RouteTable = {}) {
  const api = mockApi("PRODUCTION_COORDINATOR", { get, post });
  renderScreen(
    <DesignReviewDetail id={DESIGN_ID} artworkOf={pictureOnly} />,
    "PRODUCTION_COORDINATOR",
  );
  return api;
}

describe("Design review — round 5", () => {
  it("BO-UX-9: the preview comes before the submitted files (object page: profile → preview | files)", async () => {
    open(routes());
    const files = await screen.findByText("File đã gửi");
    const preview = screen.getByText("Màu in thật có thể khác màn hình.");
    expect(preview.compareDocumentPosition(files) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("BO-UX-8: opening 'Duyệt' runs the print-file check; blocking findings need an explicit tick", async () => {
    const api = open(
      routes({
        [PREFLIGHT]: () => ({
          passed: false,
          findings: [{ code: "FONT_NOT_EMBEDDED", detail: "Font Roboto", blocking: true }],
        }),
      }),
      { [reviewUrl]: () => ({ ...PENDING_DESIGN, status: "APPROVED", version: 8 }) },
    );
    vi.spyOn(toast, "success").mockImplementation(() => undefined);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Duyệt" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByText("Kiểm tra file mô tả thiết kế có lỗi chặn:"),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/Font chưa nhúng — Font Roboto/)).toBeInTheDocument();
    await fillCustomerSku(user, dialog);
    await platesShown(dialog);
    const confirm = within(dialog).getByRole("button", { name: "Duyệt" });
    expect(confirm).toBeDisabled();
    await user.click(within(dialog).getByLabelText("Tôi đã xem lỗi chặn và vẫn duyệt"));
    expect(confirm).toBeEnabled();
    await user.click(confirm);
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(reviewUrl, {
        version: 7,
        approved: true,
        customerSku: TYPED_SKU,
        plateChoice: { kind: "NEW" },
      }),
    );
  });

  it("BO-UX-8: a clean check says so and does not block", async () => {
    open(routes({ [PREFLIGHT]: () => ({ passed: true, findings: [] }) }));
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Duyệt" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByText("Kiểm tra file mô tả thiết kế: đạt, không có lỗi chặn."),
    ).toBeInTheDocument();
    await fillCustomerSku(user, dialog);
    await platesShown(dialog);
    expect(within(dialog).getByRole("button", { name: "Duyệt" })).toBeEnabled();
  });

  it("single queue gone (docs 12 BR-19): no 'open next' box, a decision goes back to the review rounds", async () => {
    const api = open(routes({ [PREFLIGHT]: () => ({ passed: true, findings: [] }) }), {
      [reviewUrl]: () => ({ ...PENDING_DESIGN, status: "APPROVED", version: 8 }),
    });
    vi.spyOn(toast, "success").mockImplementation(() => undefined);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Duyệt" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText("Kiểm tra file mô tả thiết kế: đạt, không có lỗi chặn.");
    expect(screen.queryByRole("checkbox", { name: /thiết kế tiếp theo/ })).toBeNull();
    await fillCustomerSku(user, dialog);
    await platesShown(dialog);
    await user.click(within(dialog).getByRole("button", { name: "Duyệt" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/design-review-rounds"));
    expect(api.get.mock.calls.some((call) => call[0] === "/designs/review-queue")).toBe(false);
  });
});
