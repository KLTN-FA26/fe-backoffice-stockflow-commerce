/**
 * Flow audit 2026-12-03 §6: the order's supplementary quotes — "Lập báo giá bổ sung" in the order's menu (gated like BE
 * `SupplementRules.refusal`, one open supplement at a time), the ones already applied, and the notice that blocks the
 * contract while one is open.
 */
import { apiError, mockApi, renderScreen } from "@/test/api-screen";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { orderAmendmentSchema } from "@/lib/domain/order-amendment-schema";

import { ObjectActions } from "@/components/shared/ObjectActions";
import { toast } from "@/components/shared/Toast";

import { ContractAmendmentNotice } from "../components/contract/ContractAmendmentNotice";
import { OrderAmendments } from "../components/contract/OrderAmendments";
import { OrderSupplementAction } from "../components/contract/OrderSupplementAction";
import { takesSupplement } from "../contract-amendment";

import type { ContractAmendmentState } from "../contract-amendment";
import type { SalesContract } from "../sales-contract-schemas";
import type { OrderReadStatus } from "../types";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
});

const BASE_ID = "6f3b5c1e-2d4a-4b8f-9c0d-1e2f3a4b5c6d";
const SUPPLEMENT_ID = "5b000000-0000-4000-8000-000000000001";
const BASE_NUMBER = "QT-20261119-0001";
const NONE: ContractAmendmentState = {
  supplement: null,
  mismatches: [],
  amendments: [],
  blocked: null,
};
const APPLIED = {
  supplementQuoteId: SUPPLEMENT_ID,
  supplementNumber: `${BASE_NUMBER}-BS1`,
  contractRevision: 2,
  totalBefore: 1_000_000,
  totalAfter: 1_200_000,
  appliedAt: "2026-12-03T00:00:00Z",
};
const OPEN = {
  quoteId: SUPPLEMENT_ID,
  quoteNumber: `${BASE_NUMBER}-BS1`,
  status: "SENT",
  visibleToCustomer: true,
};

/** The item as the order's header shows it: in the menu, which is opened here. */
async function openMenu({
  status = "Draft",
  contractStatus = "DRAFT",
  supplement = null,
  post = () => ({}),
}: {
  status?: OrderReadStatus;
  contractStatus?: "DRAFT" | "CUSTOMER_SIGNED";
  supplement?: typeof OPEN | null;
  post?: () => unknown;
} = {}) {
  const api = mockApi("SALES_STAFF", { post: { [`/quotes/${BASE_ID}/supplements`]: post } });
  renderScreen(
    <ObjectActions menuLabel="Thao tác khác" hasMenu>
      <OrderSupplementAction
        order={{
          status,
          sourceQuoteId: BASE_ID,
          sourceQuoteNumber: BASE_NUMBER,
          amendments: [],
          openSupplement: supplement,
        }}
        work={{ contract: null, live: { status: contractStatus } as SalesContract }}
      />
    </ObjectActions>,
    "SALES_STAFF",
  );
  await userEvent.click(await screen.findByRole("button", { name: "Thao tác khác" }));
  return api;
}
const item = (name: RegExp) => screen.findByRole("button", { name });

describe("OrderSupplementAction — in the order's menu", () => {
  it("đơn nháp chưa ký: lập báo giá bổ sung → mở trang sửa của nó", async () => {
    const api = await openMenu({
      post: () => ({ id: SUPPLEMENT_ID, quoteNumber: `${BASE_NUMBER}-BS1`, status: "DRAFT" }),
    });
    await userEvent.click(await item(/Lập báo giá bổ sung/));
    await waitFor(() => expect(push).toHaveBeenCalledWith(expect.stringContaining(SUPPLEMENT_ID)));
    expect(api.post).toHaveBeenCalledWith(`/quotes/${BASE_ID}/supplements`, {
      requestId: expect.any(String),
    });
  });

  it("khách đã ký hợp đồng → mục tắt, lý do ngay dưới nhãn", async () => {
    await openMenu({ status: "Pending Contract", contractStatus: "CUSTOMER_SIGNED" });
    const refused = await item(/Lập báo giá bổ sung/);
    expect(refused).toBeDisabled();
    expect(refused).toHaveTextContent(
      "Khách đã ký hợp đồng của đơn: thay đổi bây giờ là một đơn mới.",
    );
  });

  it("đã có báo giá bổ sung đang mở → mở nó thay vì lập cái thứ hai", async () => {
    await openMenu({ supplement: OPEN });
    expect(
      await screen.findByRole("link", {
        name: new RegExp(`Mở báo giá bổ sung.*${BASE_NUMBER}-BS1`),
      }),
    ).toHaveAttribute("href", expect.stringContaining(SUPPLEMENT_ID));
    expect(screen.queryByRole("button", { name: /Lập báo giá bổ sung/ })).toBeNull();
  });

  it("BE từ chối theo lý do → câu tiếng Việt cụ thể", async () => {
    const failed = vi.spyOn(toast, "error").mockImplementation(() => "");
    await openMenu({
      post: () => {
        throw apiError(409, "QUOTE_SUPPLEMENT_NOT_ALLOWED", undefined, undefined, {
          reason: "ORDER_WITHOUT_SHIPPING_PLAN",
        });
      },
    });
    await userEvent.click(await item(/Lập báo giá bổ sung/));
    await waitFor(() =>
      expect(failed).toHaveBeenCalledWith(expect.stringContaining("Đơn có dòng thiếu số thùng")),
    );
  });

  it("chỉ có ở đơn từ báo giá, trước khi hợp đồng ký, cho người lập được báo giá", () => {
    const order = { sourceQuoteId: BASE_ID, sourceQuoteNumber: BASE_NUMBER };
    expect(takesSupplement({ ...order, status: "Draft" }, () => true)).toBe(true);
    expect(takesSupplement({ ...order, status: "Pending Contract" }, () => true)).toBe(true);
    expect(takesSupplement({ ...order, status: "Confirmed" }, () => true)).toBe(false);
    expect(takesSupplement({ ...order, status: "Draft" }, () => false)).toBe(false);
    expect(
      takesSupplement(
        { sourceQuoteId: null, sourceQuoteNumber: null, status: "Draft" },
        () => true,
      ),
    ).toBe(false);
  });
});

describe("OrderAmendments — the supplementary quotes already applied", () => {
  const renderApplied = (
    amendments: Parameters<typeof OrderAmendments>[0]["order"]["amendments"],
  ) => renderScreen(<OrderAmendments order={{ currency: "VND", amendments }} />, "SALES_STAFF");

  it("an order nobody has changed has no such panel", () => {
    const { container } = renderApplied([]);
    expect(container).toBeEmptyDOMElement();
  });

  it("liệt kê các lần đã sửa: số báo giá, bản hợp đồng, tổng trước → sau", () => {
    renderApplied([APPLIED]);
    expect(
      screen.getByRole("link", { name: `${BASE_NUMBER}-BS1 · hợp đồng bản 2` }),
    ).toHaveAttribute("href", expect.stringContaining(SUPPLEMENT_ID));
    expect(screen.getByText(/1\.000\.000.*1\.200\.000/)).toBeInTheDocument();
  });

  it("BE omits totalBefore / totalAfter → the row parses and shows no before → after", () => {
    // BE OrderResponse.withoutMoney: the amendment's totals are money, left out by Jackson non_null.
    const parsed = orderAmendmentSchema.parse({
      supplementQuoteId: SUPPLEMENT_ID,
      supplementNumber: `${BASE_NUMBER}-BS1`,
      appliedAt: "2026-12-03T00:00:00Z",
      contractRevision: 2,
    });
    expect([parsed.totalBefore, parsed.totalAfter]).toEqual([null, null]);
    renderApplied([parsed]);
    expect(
      screen.getByRole("link", { name: `${BASE_NUMBER}-BS1 · hợp đồng bản 2` }),
    ).toBeInTheDocument();
    expect(screen.queryByText("→", { exact: false })).toBeNull();
  });
});

describe("ContractAmendmentNotice", () => {
  it("báo giá bổ sung đang mở: câu chặn kèm link mở báo giá (nháp → trang sửa)", () => {
    renderScreen(
      <ContractAmendmentNotice
        amendment={{
          ...NONE,
          supplement: {
            quoteId: SUPPLEMENT_ID,
            visibleToCustomer: false,
            quoteNumber: `${BASE_NUMBER}-BS1`,
            status: "DRAFT",
          },
          blocked: "Chặn",
        }}
      />,
      "SALES_STAFF",
    );
    expect(screen.getByText(/Chặn/)).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute(
      "href",
      expect.stringMatching(new RegExp(`${SUPPLEMENT_ID}.*edit|edit.*${SUPPLEMENT_ID}`)),
    );
  });

  it("không bị chặn → không có gì", () => {
    const { container } = renderScreen(<ContractAmendmentNotice amendment={NONE} />, "SALES_STAFF");
    expect(container.querySelector("#contract-send-blocked")).toBeNull();
  });
});
