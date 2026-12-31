/**
 * Hộp "Trả lại" dùng chung Sale + Điều phối (FE-02 §B6, §B8; FE-01 luật 2, 9): ghi chú bắt buộc, lỗi theo mặt in,
 * cách in đề xuất (chỉ đề xuất, cả cặp hoặc không).
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { DesignReviewDetail, SalesReviewDetail } from "..";
import { designReturnFormSchema, toReturnBody } from "../schemas-return";
import { pictureOnly } from "./artwork-slot";
import { ARTIFACTS, CUSTOMER, CUSTOMER_ID, DESIGN_ID, PENDING_DESIGN } from "./fixtures";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

describe("designReturnFormSchema + toReturnBody", () => {
  it("ghi chú bắt buộc (FE-01 luật 9)", () => {
    const result = designReturnFormSchema.safeParse({ notes: "   ", issues: [], suggestion: "" });
    expect(result.success).toBe(false);
  });

  it("bỏ trường rỗng của lỗi; cặp cách in đề xuất tách đủ hai trường", () => {
    const parsed = designReturnFormSchema.parse({
      notes: " Đổi sang offset ",
      issues: [
        { rule: "OTHER", surfaceCode: "BODY", note: "Logo cần lớn hơn" },
        { rule: "ON_SEAM", surfaceCode: "", note: "  " },
      ],
      suggestion: "OFFSET|FULL_WRAP",
    });
    expect(toReturnBody(parsed)).toEqual({
      notes: "Đổi sang offset",
      issues: [
        { rule: "OTHER", surfaceCode: "BODY", note: "Logo cần lớn hơn" },
        { rule: "ON_SEAM" },
      ],
      suggestedPrintMethodCode: "OFFSET",
      suggestedPrintLayout: "FULL_WRAP",
    });
  });

  it("lỗi ở mặt nắp, mặt đáy của hộp gửi đúng mã mặt của BE", () => {
    const parsed = designReturnFormSchema.parse({
      notes: "Sửa nắp",
      issues: [
        { rule: "OTHER", surfaceCode: "TOP", note: "Chữ sát mép" },
        { rule: "OTHER", surfaceCode: "BOTTOM", note: "" },
      ],
      suggestion: "",
    });
    expect(toReturnBody(parsed).issues).toEqual([
      { rule: "OTHER", surfaceCode: "TOP", note: "Chữ sát mép" },
      { rule: "OTHER", surfaceCode: "BOTTOM" },
    ]);
  });

  it("không đề xuất → không gửi trường cách in nào", () => {
    const parsed = designReturnFormSchema.parse({ notes: "Sửa", issues: [], suggestion: "" });
    expect(toReturnBody(parsed)).toEqual({ notes: "Sửa", issues: [] });
  });
});

const ROUND_ID = "0r000000-0000-7000-8000-0000000000c1";
const D1 = "0d000000-0000-7000-8000-0000000000c1";
const returnUrl = `/design-sales-reviews/${ROUND_ID}/designs/${D1}/return`;
const EFFECTIVE = {
  variantId: "v1",
  sku: PENDING_DESIGN.sku,
  templates: [
    {
      code: PENDING_DESIGN.templateCode,
      options: [
        { methodCode: "SCREEN", methodName: "In lụa", printLayout: "ONE_SIDE" },
        { methodCode: "OFFSET", methodName: "In offset", printLayout: "FULL_WRAP" },
      ],
    },
  ],
};
const ROUND = {
  id: ROUND_ID,
  projectId: "0p000000-0000-7000-8000-0000000000c9",
  projectName: "Bộ ly Cà phê An",
  customerId: CUSTOMER_ID,
  submittedBy: CUSTOMER_ID,
  submittedAt: "2026-12-14T02:00:00Z",
  designs: [
    {
      designId: D1,
      design: { ...PENDING_DESIGN, id: D1, name: "Ly 12oz", status: "SALES_REVIEW" },
      roundState: "SALES_REVIEW",
    },
  ],
};

function openReturn(post: Record<string, () => unknown>) {
  const api = mockApi("SALES_STAFF", {
    get: {
      [`/design-sales-reviews/${ROUND_ID}`]: () => ROUND,
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      "/print-methods/effective": () => EFFECTIVE,
    },
    post,
  });
  renderScreen(<SalesReviewDetail roundId={ROUND_ID} />, "SALES_STAFF");
  return api;
}

async function startReturn(user: ReturnType<typeof userEvent.setup>) {
  const panel = await screen.findByRole("region", { name: "Thiết kế trong vòng" });
  const row = within(panel).getByText("Ly 12oz").closest("tr") as HTMLElement;
  await user.click(within(row).getByRole("button", { name: /Thao tác/ }));
  await user.click(await screen.findByRole("button", { name: "Trả lại" }));
  return screen.findByRole("dialog");
}

describe("Sale trả lại một bản", () => {
  it("gửi ghi chú, lỗi theo mặt in và cách in đề xuất đúng ReturnRequest", async () => {
    const api = openReturn({
      [returnUrl]: () => ({ ...ROUND.designs[0]?.design, status: "DRAFT" }),
    });
    const user = userEvent.setup();
    const dialog = await startReturn(user);
    expect(within(dialog).getByText("Sale trả lại thiết kế cho khách")).toBeInTheDocument();
    await user.type(
      within(dialog).getByRole("textbox", { name: /Lý do trả lại/ }),
      "Đổi sang offset",
    );
    await user.click(within(dialog).getByRole("combobox", { name: "Cách in đề xuất (tuỳ chọn)" }));
    await user.click(await screen.findByRole("option", { name: "In offset · Quấn quanh thân" }));
    await user.click(within(dialog).getByRole("button", { name: "Thêm lỗi" }));
    await user.click(within(dialog).getByRole("combobox", { name: "Mặt in 1" }));
    // hộp in cả nắp và đáy, nên trả lại được cho hai mặt đó
    expect(await screen.findByRole("option", { name: "Mặt nắp" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Mặt đáy" })).toBeInTheDocument();
    await user.click(await screen.findByRole("option", { name: "Thân ly" }));
    await user.type(
      within(dialog).getByRole("textbox", { name: "Ghi chú cho lỗi này" }),
      "Logo nhỏ",
    );
    await user.click(within(dialog).getByRole("button", { name: "Trả lại" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(returnUrl, {
        version: PENDING_DESIGN.version,
        notes: "Đổi sang offset",
        issues: [{ rule: "OTHER", surfaceCode: "BODY", note: "Logo nhỏ" }],
        suggestedPrintMethodCode: "OFFSET",
        suggestedPrintLayout: "FULL_WRAP",
      }),
    );
  });

  it("không ghi chú → báo ngay, không gửi", async () => {
    const api = openReturn({ [returnUrl]: () => ROUND.designs[0]?.design });
    const user = userEvent.setup();
    const dialog = await startReturn(user);
    await user.click(within(dialog).getByRole("button", { name: "Trả lại" }));
    expect(
      await within(dialog).findByText("Nhập lý do trả lại để khách biết cần sửa gì"),
    ).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("khách vừa rút (409 DESIGN_NOT_IN_SALES_REVIEW) → đóng hộp, tải lại lượt", async () => {
    const api = openReturn({
      [returnUrl]: () => {
        throw apiError(409, "DESIGN_NOT_IN_SALES_REVIEW");
      },
    });
    const user = userEvent.setup();
    const dialog = await startReturn(user);
    await user.type(within(dialog).getByRole("textbox", { name: /Lý do trả lại/ }), "Sửa logo");
    await user.click(within(dialog).getByRole("button", { name: "Trả lại" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const roundCalls = () =>
      api.get.mock.calls.filter(([url]) => url === `/design-sales-reviews/${ROUND_ID}`).length;
    await waitFor(() => expect(roundCalls()).toBeGreaterThan(1));
  });

  it("lỗi theo trường của BE đặt về đúng ô", async () => {
    openReturn({
      [returnUrl]: () => {
        throw apiError(400, "VALIDATION_FAILED", { notes: "Ghi chú quá dài theo BE" });
      },
    });
    const user = userEvent.setup();
    const dialog = await startReturn(user);
    await user.type(within(dialog).getByRole("textbox", { name: /Lý do trả lại/ }), "Sửa logo");
    await user.click(within(dialog).getByRole("button", { name: "Trả lại" }));
    expect(await within(dialog).findByText("Ghi chú quá dài theo BE")).toBeInTheDocument();
  });

  it("mẫu hộp: cách in đề xuất gọi tên mặt được in", async () => {
    mockApi("SALES_STAFF", {
      get: {
        [`/design-sales-reviews/${ROUND_ID}`]: () => ROUND,
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
        "/print-methods/effective": () => ({
          ...EFFECTIVE,
          templates: EFFECTIVE.templates.map((template) => ({ ...template, shape: "BOX" })),
        }),
      },
    });
    renderScreen(<SalesReviewDetail roundId={ROUND_ID} />, "SALES_STAFF");
    const user = userEvent.setup();
    const dialog = await startReturn(user);
    await user.click(
      await within(dialog).findByRole("combobox", { name: "Cách in đề xuất (tuỳ chọn)" }),
    );
    expect(await screen.findByRole("option", { name: "In lụa · Mặt nắp" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "In offset · Cả sáu mặt" })).toBeInTheDocument();
  });

  it("không đọc được cách in của mẫu → vẫn trả lại được, không có ô đề xuất", async () => {
    mockApi("SALES_STAFF", {
      get: {
        [`/design-sales-reviews/${ROUND_ID}`]: () => ROUND,
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
        "/print-methods/effective": () => {
          throw apiError(403, "FORBIDDEN");
        },
      },
    });
    renderScreen(<SalesReviewDetail roundId={ROUND_ID} />, "SALES_STAFF");
    const user = userEvent.setup();
    const dialog = await startReturn(user);
    expect(
      await within(dialog).findByText(/Không đọc được các cách in của mẫu/),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByRole("combobox", { name: "Cách in đề xuất (tuỳ chọn)" }),
    ).not.toBeInTheDocument();
  });
});

describe("Điều phối trả lại (POST /designs/{id}/reviews)", () => {
  it("kèm lỗi và cách in đề xuất trong DecisionRequest", async () => {
    const detailUrl = `/designs/${DESIGN_ID}`;
    const api = mockApi("PRODUCTION_COORDINATOR", {
      get: {
        [detailUrl]: () => PENDING_DESIGN,
        [`${detailUrl}/artifacts`]: () => ARTIFACTS,
        [`${detailUrl}/history`]: () => ({
          items: [],
          page: 0,
          size: 200,
          totalElements: 0,
          totalPages: 0,
        }),
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
        "/print-methods/effective": () => EFFECTIVE,
      },
      post: {
        [`${detailUrl}/reviews`]: () => ({ ...PENDING_DESIGN, status: "DRAFT", version: 8 }),
      },
    });
    renderScreen(
      <DesignReviewDetail id={DESIGN_ID} artworkOf={pictureOnly} />,
      "PRODUCTION_COORDINATOR",
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Trả lại" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(
      within(dialog).getByRole("textbox", { name: /Lý do trả lại/ }),
      "Logo trên khe nối",
    );
    await user.click(within(dialog).getByRole("button", { name: "Thêm lỗi" }));
    await user.click(within(dialog).getByRole("combobox", { name: "Loại lỗi 1" }));
    await user.click(await screen.findByRole("option", { name: "Nằm trên khe nối" }));
    await user.click(within(dialog).getByRole("combobox", { name: "Cách in đề xuất (tuỳ chọn)" }));
    await user.click(await screen.findByRole("option", { name: "In lụa · Một mặt" }));
    await user.click(within(dialog).getByRole("button", { name: "Trả lại" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${detailUrl}/reviews`, {
        version: PENDING_DESIGN.version,
        approved: false,
        notes: "Logo trên khe nối",
        issues: [{ rule: "ON_SEAM" }],
        suggestedPrintMethodCode: "SCREEN",
        suggestedPrintLayout: "ONE_SIDE",
      }),
    );
  });
});
