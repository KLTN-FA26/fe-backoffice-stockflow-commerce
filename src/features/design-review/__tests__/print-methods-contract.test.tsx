/**
 * Hợp đồng mới của BE nhánh feat/design-print-methods (FE-02 §2, §5, §A9, §B6): bước Sale xem trước (`SALES_REVIEW`),
 * khách rút lại (`WITHDRAWN`), thông tin in trên bản thiết kế, `printColor` bỏ hẳn.
 */

import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DESIGN_STATUSES } from "@/constants";

import { mockApi, renderScreen } from "@/test/api-screen";

import { ReviewRoundDetail } from "..";
import { DESIGN_TRANSITIONS } from "../lifecycle";
import { designDtoSchema, reviewRoundDtoSchema } from "../schemas";
import { noDialog } from "./artwork-slot";
import { CUSTOMER, CUSTOMER_ID, PENDING_DESIGN } from "./fixtures";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const ROUND_ID = "0r000000-0000-7000-8000-0000000000aa";
const D1 = "0d000000-0000-7000-8000-0000000000a1";
const D2 = "0d000000-0000-7000-8000-0000000000a2";

const roundWire = (designs: unknown[]) => ({
  id: ROUND_ID,
  projectId: "0p000000-0000-7000-8000-0000000000a9",
  projectName: "Bộ ly Cà phê An",
  customerId: CUSTOMER_ID,
  submittedBy: CUSTOMER_ID,
  submittedAt: "2026-12-14T02:00:00Z",
  imageRightsTerms: "IMAGE-RIGHTS/1",
  designs,
});

describe("DESIGN_TRANSITIONS (FE-01 §3.1, luật 9–11)", () => {
  it("mọi trạng thái của BE DesignStatus có mặt trong bảng", () => {
    expect(Object.keys(DESIGN_TRANSITIONS).sort()).toEqual([...DESIGN_STATUSES].sort());
  });

  it("khách gửi lượt → luôn vào SALES_REVIEW, không có đường tắt tới Điều phối", () => {
    expect(DESIGN_TRANSITIONS.DRAFT).toEqual(["SALES_REVIEW"]);
  });

  it("SALES_REVIEW → Sale chuyển duyệt (PENDING_REVIEW) hoặc về nháp (Sale trả / khách rút)", () => {
    expect(DESIGN_TRANSITIONS.SALES_REVIEW).toEqual(["PENDING_REVIEW", "DRAFT"]);
  });

  it("ARCHIVED là trạng thái cuối", () => {
    expect(DESIGN_TRANSITIONS.ARCHIVED).toEqual([]);
  });
});

describe("designDtoSchema — DesignDraftResponse mới", () => {
  it("đọc SALES_REVIEW, print và lastReturn; trường null bị Jackson bỏ thì vẫn parse", () => {
    const parsed = designDtoSchema.parse({
      ...PENDING_DESIGN,
      status: "SALES_REVIEW",
      variantSlug: "ly-giay-12oz",
      print: {
        methodCode: "SCREEN",
        methodName: "In lụa",
        layout: "ONE_SIDE",
        countedColours: 2,
        maxColours: 3,
        overLimitPolicy: "BLOCK",
      },
    });
    expect(parsed.status).toBe("SALES_REVIEW");
    expect(parsed.print).toMatchObject({
      methodName: "In lụa",
      countedColours: 2,
      reviewFlags: [],
    });
    expect(parsed.print?.confirmed).toBeNull();
  });

  it("bản bị Sale trả: lastReturn kèm lỗi theo phần tử và cách in đề xuất", () => {
    const parsed = designDtoSchema.parse({
      ...PENDING_DESIGN,
      status: "DRAFT",
      lastReturn: {
        decision: "SALES_RETURNED",
        notes: "Anh muốn in quanh thân, đổi sang offset",
        returnedAt: "2026-12-14T03:10:00Z",
        issues: [
          { rule: "OTHER", surfaceCode: "BODY", elementId: "img-1", note: "Logo cần lớn hơn" },
        ],
        suggestedPrintMethodCode: "OFFSET",
        suggestedPrintLayout: "FULL_WRAP",
      },
    });
    expect(parsed.lastReturn).toMatchObject({
      decision: "SALES_RETURNED",
      suggestedPrintMethodCode: "OFFSET",
    });
    expect(parsed.lastReturn?.issues).toHaveLength(1);
  });

  it("bản đã duyệt: print.confirmed giữ số màu, số bản đã xác nhận", () => {
    const parsed = designDtoSchema.parse({
      ...PENDING_DESIGN,
      status: "APPROVED",
      print: {
        methodCode: "SCREEN",
        methodName: "In lụa",
        layout: "ONE_SIDE",
        confirmed: {
          methodCode: "SCREEN",
          methodName: "In lụa",
          layout: "ONE_SIDE",
          colourCount: 2,
          plateCount: 2,
        },
      },
    });
    expect(parsed.print?.confirmed).toMatchObject({ colourCount: 2, plateCount: 2 });
  });

  it("dữ liệu của BE cũ (còn printColor, chưa có print) vẫn đọc được, printColor bị bỏ", () => {
    const parsed = designDtoSchema.parse({ ...PENDING_DESIGN, printColor: "BLACK_ONLY" });
    expect(parsed).not.toHaveProperty("printColor");
    expect(parsed.print).toBeNull();
  });

  it("lastReturn.decision lạ bị từ chối (chỉ SALES_RETURNED / RETURNED)", () => {
    const result = designDtoSchema.safeParse({
      ...PENDING_DESIGN,
      status: "DRAFT",
      lastReturn: { decision: "WITHDRAWN", notes: "x", returnedAt: "2026-12-14T03:10:00Z" },
    });
    expect(result.success).toBe(false);
  });
});

describe("reviewRoundDtoSchema — DesignReviewRoundResponse mới", () => {
  it("đọc WITHDRAWN, roundState, salesOutcome và mã cam kết quyền hình ảnh", () => {
    const parsed = reviewRoundDtoSchema.parse(
      roundWire([
        {
          designId: D1,
          design: { ...PENDING_DESIGN, id: D1 },
          salesOutcome: "FORWARDED",
          salesDecidedAt: "2026-12-14T02:30:00Z",
          roundState: "PENDING_REVIEW",
        },
        {
          designId: D2,
          outcome: "WITHDRAWN",
          decidedAt: "2026-12-14T02:10:00Z",
          roundState: "WITHDRAWN",
        },
      ]),
    );
    expect(parsed.imageRightsTerms).toBe("IMAGE-RIGHTS/1");
    expect(parsed.designs.map((d) => d.roundState)).toEqual(["PENDING_REVIEW", "WITHDRAWN"]);
    expect(parsed.designs[0]?.salesOutcome).toBe("FORWARDED");
  });

  it("lượt cũ không có roundState vẫn đọc được", () => {
    const parsed = reviewRoundDtoSchema.parse(
      roundWire([{ designId: D1, design: { ...PENDING_DESIGN, id: D1 } }]),
    );
    expect(parsed.designs[0]?.roundState).toBeNull();
  });
});

describe("Chi tiết lượt — bản khách đã rút", () => {
  it("hiện 'Khách đã rút', không có nút quyết định trên dòng đó", async () => {
    const data = roundWire([
      {
        designId: D1,
        design: { ...PENDING_DESIGN, id: D1, name: "Ly A" },
        roundState: "PENDING_REVIEW",
      },
      {
        designId: D2,
        outcome: "WITHDRAWN",
        decidedAt: "2026-12-14T02:10:00Z",
        roundState: "WITHDRAWN",
      },
    ]);
    mockApi("PRODUCTION_COORDINATOR", {
      get: {
        [`/design-review-rounds/${ROUND_ID}`]: () => data,
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      },
    });
    renderScreen(
      <ReviewRoundDetail roundId={ROUND_ID} artworkOf={noDialog} />,
      "PRODUCTION_COORDINATOR",
    );
    const panel = await screen.findByRole("region", { name: "Thiết kế trong vòng" });
    const withdrawn = within(panel).getByText("Khách đã rút").closest("tr") as HTMLElement;
    expect(within(withdrawn).queryByRole("link")).not.toBeInTheDocument();
    expect(within(withdrawn).queryByRole("button")).not.toBeInTheDocument();
  });
});
