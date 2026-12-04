/**
 * Flow audit 2026-12-03 §6: the order's supplementary quotes — "Lập báo giá bổ sung" (gated like BE
 * `SupplementRules.refusal`, one open supplement at a time) and the notice that blocks the contract while one is open.
 */
import { apiError, mockApi, renderScreen } from "@/test/api-screen";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { orderAmendmentSchema } from "@/lib/domain/order-amendment-schema";

import { ContractAmendmentNotice } from "../components/contract/ContractAmendmentNotice";
import { OrderAmendments } from "../components/contract/OrderAmendments";

import type { ContractAmendmentState } from "../contract-amendment";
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
const page = (items: unknown[]) => ({
  items,
  page: 0,
  size: 20,
  totalElements: items.length,
  totalPages: 1,
});
const order = (status: OrderReadStatus) => ({
  status,
  currency: "VND",
  sourceQuoteId: BASE_ID,
  sourceQuoteNumber: BASE_NUMBER,
});

function renderAmendments(
  status: OrderReadStatus,
  contractStatus: string | null,
  routes: { open?: unknown[]; post?: () => unknown } = {},
  amendment: ContractAmendmentState = NONE,
) {
  const api = mockApi("SALES_STAFF", {
    get: { "/quotes": () => page(routes.open ?? []) },
    post: { [`/quotes/${BASE_ID}/supplements`]: routes.post ?? (() => ({})) },
  });
  renderScreen(
    <OrderAmendments
      order={order(status)}
      contractStatus={contractStatus}
      amendment={
        routes.open?.[0]
          ? {
              ...amendment,
              supplement: {
                quoteId: SUPPLEMENT_ID,
                quoteNumber: BASE_NUMBER + "-BS1",
                status: "SENT",
                visibleToCustomer: true,
              },
            }
          : amendment
      }
    />,
    "SALES_STAFF",
  );
  return api;
}

describe("OrderAmendments", () => {
  it("đơn nháp chưa ký: lập báo giá bổ sung → mở trang sửa của nó", async () => {
    const api = renderAmendments("Draft", "DRAFT", {
      post: () => ({ id: SUPPLEMENT_ID, quoteNumber: `${BASE_NUMBER}-BS1`, status: "DRAFT" }),
    });
    const button = await screen.findByRole("button", { name: "Lập báo giá bổ sung" });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    await waitFor(() => expect(push).toHaveBeenCalledWith(expect.stringContaining(SUPPLEMENT_ID)));
    expect(api.post).toHaveBeenCalledWith(`/quotes/${BASE_ID}/supplements`, {
      requestId: expect.any(String),
    });
  });

  it("khách đã ký hợp đồng → nút tắt, lý do ngay dưới", async () => {
    renderAmendments("Pending Contract", "CUSTOMER_SIGNED");
    expect(await screen.findByRole("button", { name: "Lập báo giá bổ sung" })).toBeDisabled();
    expect(
      screen.getByText("Khách đã ký hợp đồng của đơn: thay đổi bây giờ là một đơn mới."),
    ).toBeInTheDocument();
  });

  it("đã có báo giá bổ sung đang mở → nút mở nó thay vì lập cái thứ hai", async () => {
    renderAmendments("Draft", "DRAFT", {
      open: [{ id: SUPPLEMENT_ID, quoteNumber: `${BASE_NUMBER}-BS1`, status: "SENT" }],
    });
    expect(await screen.findByRole("link", { name: `Mở ${BASE_NUMBER}-BS1` })).toHaveAttribute(
      "href",
      expect.stringContaining(SUPPLEMENT_ID),
    );
    expect(screen.queryByRole("button", { name: "Lập báo giá bổ sung" })).toBeNull();
  });

  it("BE từ chối theo lý do → câu tiếng Việt cụ thể", async () => {
    renderAmendments("Draft", "DRAFT", {
      post: () => {
        throw apiError(409, "QUOTE_SUPPLEMENT_NOT_ALLOWED", undefined, undefined, {
          reason: "ORDER_WITHOUT_SHIPPING_PLAN",
        });
      },
    });
    const button = await screen.findByRole("button", { name: "Lập báo giá bổ sung" });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Đơn có dòng thiếu số thùng hoặc phụ phí vận chuyển",
    );
  });

  it("đơn đã xác nhận: chỉ liệt kê các lần đã sửa, không có nút", async () => {
    renderAmendments(
      "Confirmed",
      "SIGNED",
      {},
      {
        ...NONE,
        amendments: [
          {
            supplementQuoteId: SUPPLEMENT_ID,
            supplementNumber: `${BASE_NUMBER}-BS1`,
            contractRevision: 2,
            totalBefore: 1_000_000,
            totalAfter: 1_200_000,
            appliedAt: "2026-12-03T00:00:00Z",
          },
        ],
      },
    );
    expect(
      await screen.findByRole("link", { name: `${BASE_NUMBER}-BS1 · hợp đồng bản 2` }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lập báo giá bổ sung" })).toBeNull();
  });
});

describe("OrderAmendments — reader without payment-installments:READ", () => {
  it("BE omits totalBefore / totalAfter → the row parses and shows no before → after", async () => {
    // BE OrderResponse.withoutMoney: the amendment's totals are money, left out by Jackson non_null.
    const parsed = orderAmendmentSchema.parse({
      supplementQuoteId: SUPPLEMENT_ID,
      supplementNumber: `${BASE_NUMBER}-BS1`,
      appliedAt: "2026-12-03T00:00:00Z",
      contractRevision: 2,
    });
    expect([parsed.totalBefore, parsed.totalAfter]).toEqual([null, null]);
    renderAmendments("Confirmed", "SIGNED", {}, { ...NONE, amendments: [parsed] });
    expect(
      await screen.findByRole("link", { name: `${BASE_NUMBER}-BS1 · hợp đồng bản 2` }),
    ).toBeInTheDocument();
    expect(screen.queryByText("→", { exact: false })).toBeNull();
  });

  it("với tổng tiền → vẫn hiện trước → sau", async () => {
    renderAmendments(
      "Confirmed",
      "SIGNED",
      {},
      {
        ...NONE,
        amendments: [
          {
            supplementQuoteId: SUPPLEMENT_ID,
            supplementNumber: `${BASE_NUMBER}-BS1`,
            contractRevision: 2,
            totalBefore: 1_000_000,
            totalAfter: 1_200_000,
            appliedAt: "2026-12-03T00:00:00Z",
          },
        ],
      },
    );
    expect(await screen.findByText(/1\.000\.000.*1\.200\.000/)).toBeInTheDocument();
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
