/**
 * Duyệt kỹ thuật với thông tin in (FE-02 §B8, FE-01 luật 21; BE `DesignSnapshotPrint.confirmed`): khối "Thông tin in",
 * xác nhận số màu / số bản / lý do vượt, vòng duyệt theo `roundState`.
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { DesignReviewDetail } from "..";
import { decisionBody } from "../decision-body";
import { approvePrintIssues, toApproveConfirm } from "../schemas-approve";
import { roundProgress } from "../selectors";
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
} from "./fixtures";

import type { ReviewRound } from "../types";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const PRINT = {
  methodCode: "SCREEN",
  methodName: "In lụa",
  layout: "ONE_SIDE",
  countedColours: 2,
  maxColours: 3,
  overLimitPolicy: "BLOCK",
  reviewFlags: [],
  confirmed: null,
  artworkForm: null,
};
const fields = (
  patch: Partial<{ colourCount: string; plateCount: string; overLimitReason: string }>,
) => ({
  colourCount: "",
  plateCount: "",
  overLimitReason: "",
  ...patch,
});

describe("approvePrintIssues — gương DesignSnapshotPrint.confirmed", () => {
  it("trống hết → hợp lệ (BE lấy số máy đếm)", () => {
    expect(approvePrintIssues(PRINT, fields({}))).toEqual({});
  });

  it("số màu nhỏ hơn số máy đếm hoặc quá 12 → lỗi ô số màu", () => {
    expect(approvePrintIssues(PRINT, fields({ colourCount: "1" }))).toHaveProperty("colourCount");
    expect(approvePrintIssues(PRINT, fields({ colourCount: "13" }))).toHaveProperty("colourCount");
  });

  it("số bản từ max(số màu,1) đến số màu + 2", () => {
    expect(approvePrintIssues(PRINT, fields({ plateCount: "4" }))).toEqual({});
    expect(approvePrintIssues(PRINT, fields({ plateCount: "1" }))).toHaveProperty("plateCount");
    expect(approvePrintIssues(PRINT, fields({ plateCount: "5" }))).toHaveProperty("plateCount");
  });

  it("vượt giới hạn dưới chính sách Chặn → không duyệt được", () => {
    expect(approvePrintIssues(PRINT, fields({ colourCount: "4" })).colourCount).toMatch(
      /4 màu, cách in chỉ cho tối đa 3/,
    );
  });

  it("vượt dưới chính sách Cần soát → bắt buộc lý do", () => {
    const review = { ...PRINT, overLimitPolicy: "REVIEW" };
    expect(approvePrintIssues(review, fields({ colourCount: "4" }))).toHaveProperty(
      "overLimitReason",
    );
    expect(
      approvePrintIssues(
        review,
        fields({ colourCount: "4", overLimitReason: "Khách chịu rủi ro" }),
      ),
    ).toEqual({});
  });

  it("bản chưa có cách in → không kiểm gì", () => {
    expect(approvePrintIssues(null, fields({ colourCount: "x" }))).toEqual({});
  });

  it("toApproveConfirm chỉ gửi ô đã gõ; lý do chỉ khi thật sự vượt", () => {
    expect(toApproveConfirm(PRINT, fields({}))).toEqual({});
    expect(toApproveConfirm(PRINT, fields({ plateCount: "3", overLimitReason: "thừa" }))).toEqual({
      plateCount: 3,
    });
    const review = { ...PRINT, overLimitPolicy: "REVIEW" };
    expect(
      toApproveConfirm(review, fields({ colourCount: "4", overLimitReason: " Lý do " })),
    ).toEqual({
      colourCount: 4,
      overLimitReason: "Lý do",
    });
  });
});

/** Cờ thật BE ghi khi ảnh đo được nhiều màu hơn khách chọn: số màu ước tính của cả thiết kế (`estimated`). */
const flagged = (estimated: number, counted = 1) => ({
  ...PRINT,
  countedColours: counted,
  reviewFlags: [
    {
      rule: "COLOR_COUNT_UNCERTAIN",
      surfaceCode: "BODY",
      estimated,
      values: { measuredInks: 2, declaredInks: 0, measuredTone: "FLAT" },
    },
  ],
});

describe("số màu mặc định theo số máy đo khi lớn hơn số khách chọn", () => {
  it("ước tính 3 > đếm 1, ô trống → hợp lệ và gửi { colourCount: 3 }", () => {
    expect(approvePrintIssues(flagged(3), fields({}))).toEqual({});
    expect(toApproveConfirm(flagged(3), fields({}))).toEqual({ colourCount: 3 });
  });

  it("ước tính 5 > giới hạn 3 dưới chính sách Chặn → báo không duyệt được ngay khi ô trống", () => {
    expect(approvePrintIssues(flagged(5), fields({})).colourCount).toMatch(
      /5 màu, cách in chỉ cho tối đa 3/,
    );
  });

  it("người duyệt gõ 2 (≥ số khách chọn 1) → gửi đúng số đã gõ", () => {
    expect(approvePrintIssues(flagged(3), fields({ colourCount: "2" }))).toEqual({});
    expect(toApproveConfirm(flagged(3), fields({ colourCount: "2" }))).toEqual({ colourCount: 2 });
  });

  it("không có ước tính lớn hơn → như cũ: ô trống không gửi colourCount", () => {
    expect(toApproveConfirm(flagged(1), fields({}))).toEqual({});
  });
});

describe("decisionBody", () => {
  it("duyệt gửi SKU + xác nhận; không lẫn trường của trả lại", () => {
    expect(
      decisionBody({
        id: "d",
        version: 9,
        approved: true,
        notes: undefined,
        customerSku: "LY-1-XANH",
        colourCount: 2,
        plateCount: 2,
        issues: [{ rule: "OTHER" }],
      }),
    ).toEqual({
      version: 9,
      approved: true,
      customerSku: "LY-1-XANH",
      colourCount: 2,
      plateCount: 2,
    });
  });
});

describe("roundProgress theo roundState", () => {
  it("bản còn ở bước Sale không tính là 'còn chờ' của Điều phối", () => {
    const round = {
      designs: [
        { designId: "a", design: PENDING_DESIGN, roundState: "PENDING_REVIEW" },
        {
          designId: "b",
          design: { ...PENDING_DESIGN, status: "SALES_REVIEW" },
          roundState: "SALES_REVIEW",
        },
        { designId: "c", outcome: "WITHDRAWN", roundState: "WITHDRAWN" },
      ],
    } as unknown as ReviewRound;
    expect(roundProgress(round)).toEqual({ approved: 0, returned: 0, waiting: 1, atSales: 1 });
  });
});

const detailUrl = `/designs/${DESIGN_ID}`;
function openDetail(design: unknown, post: Record<string, () => unknown> = {}) {
  const api = mockApi("PRODUCTION_COORDINATOR", {
    get: {
      [detailUrl]: () => design,
      [`${detailUrl}/artifacts`]: () => ARTIFACTS,
      [`${detailUrl}/history`]: () => bePage([]),
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      ...skuCheckRoute(DESIGN_ID),
      ...plateOptionsRoute(DESIGN_ID),
    },
    post,
  });
  renderScreen(
    <DesignReviewDetail id={DESIGN_ID} artworkOf={pictureOnly} />,
    "PRODUCTION_COORDINATOR",
  );
  return api;
}

describe("Màn duyệt kỹ thuật — thông tin in", () => {
  it("khối 'Thông tin in': cách in, '2 màu · cách in cho tối đa 3', cờ cần soát bằng tiếng Việt", async () => {
    openDetail({
      ...PENDING_DESIGN,
      print: {
        ...PRINT,
        reviewFlags: [{ rule: "SPECIAL_INK", surfaceCode: "BODY", message: "special" }],
      },
    });
    const panel = await screen.findByRole("region", { name: "Thông tin in" });
    expect(within(panel).getByText("In lụa · Một mặt")).toBeInTheDocument();
    expect(within(panel).getByText("2 màu · cách in cho tối đa 3")).toBeInTheDocument();
    expect(within(panel).getByText("Mực đặc biệt cần kiểm")).toBeInTheDocument();
    expect(within(panel).queryByText("special")).not.toBeInTheDocument();
  });

  it("ly loe: hiện dạng file in thân ly theo cách in; túi / ly thẳng (BE bỏ trường) không hiện", async () => {
    openDetail({ ...PENDING_DESIGN, print: { ...PRINT, artworkForm: "RECT_MEDIAN" } });
    const panel = await screen.findByRole("region", { name: "Thông tin in" });
    expect(within(panel).getByText("Dạng file in thân ly")).toBeInTheDocument();
    expect(
      within(panel).getByText(
        "Chữ nhật theo đường giữa thân ly, xưởng tự bẻ cong theo thân ly khi chế bản",
      ),
    ).toBeInTheDocument();
  });

  it("không có artworkForm → không có dòng dạng file", async () => {
    openDetail({ ...PENDING_DESIGN, print: PRINT });
    const panel = await screen.findByRole("region", { name: "Thông tin in" });
    expect(within(panel).queryByText("Dạng file in thân ly")).not.toBeInTheDocument();
  });

  it("vượt màu dưới Cần soát: hiện ô lý do, gửi colourCount + overLimitReason", async () => {
    const api = openDetail(
      { ...PENDING_DESIGN, print: { ...PRINT, countedColours: 4, overLimitPolicy: "REVIEW" } },
      { [`${detailUrl}/reviews`]: () => ({ ...PENDING_DESIGN, status: "APPROVED" }) },
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Duyệt" }));
    const dialog = await screen.findByRole("dialog");
    await fillCustomerSku(user, dialog);
    await platesShown(dialog);
    const approve = within(dialog).getByRole("button", { name: "Duyệt" });
    expect(approve).toBeDisabled();
    await user.type(
      within(dialog).getByLabelText("Lý do duyệt vượt giới hạn màu"),
      "Khách đồng ý in 4 màu",
    );
    await waitFor(() => expect(approve).toBeEnabled());
    await user.click(approve);
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        `${detailUrl}/reviews`,
        expect.objectContaining({ approved: true, overLimitReason: "Khách đồng ý in 4 màu" }),
      ),
    );
  });

  it("số đo lớn hơn số khách chọn: ô số màu gợi ý số đo, duyệt để trống thì gửi số đo", async () => {
    const api = openDetail(
      { ...PENDING_DESIGN, print: flagged(3) },
      { [`${detailUrl}/reviews`]: () => ({ ...PENDING_DESIGN, status: "APPROVED" }) },
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Duyệt" }));
    const dialog = await screen.findByRole("dialog");
    await fillCustomerSku(user, dialog);
    await platesShown(dialog);
    expect(within(dialog).getByLabelText("Số màu")).toHaveAttribute("placeholder", "3");
    expect(
      within(dialog).getByText(
        "Trống = 3 (hệ thống đo từ ảnh). Không nhỏ hơn 1 (số màu của thiết kế).",
      ),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Duyệt" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        `${detailUrl}/reviews`,
        expect.objectContaining({ approved: true, colourCount: 3 }),
      ),
    );
  });

  it("vượt màu dưới Chặn: báo không duyệt được, nút Duyệt tắt", async () => {
    openDetail({ ...PENDING_DESIGN, print: { ...PRINT, countedColours: 4 } });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Duyệt" }));
    const dialog = await screen.findByRole("dialog");
    await fillCustomerSku(user, dialog);
    await platesShown(dialog);
    expect(within(dialog).getByText(/4 màu, cách in chỉ cho tối đa 3/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Duyệt" })).toBeDisabled();
  });

  it("bản đã duyệt: hiện thông tin đã xác nhận từ print.confirmed", async () => {
    openDetail({
      ...PENDING_DESIGN,
      status: "APPROVED",
      print: {
        ...PRINT,
        confirmed: {
          methodCode: "SCREEN",
          methodName: "In lụa",
          layout: "ONE_SIDE",
          colourCount: 2,
          plateCount: 3,
        },
      },
    });
    const panel = await screen.findByRole("region", { name: "Thông tin in" });
    expect(within(panel).getByText("In lụa · Một mặt · 2 màu (3 bản)")).toBeInTheDocument();
  });
});
