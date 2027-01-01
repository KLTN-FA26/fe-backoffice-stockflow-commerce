/**
 * Tổng hợp in theo dự án trên chi tiết vòng duyệt (FE-02 §B8 `print-summary`, FE-01 §3.2 bước 9).
 */

import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { ReviewRoundDetail } from "..";
import { noDialog } from "./artwork-slot";
import { CUSTOMER, CUSTOMER_ID, PENDING_DESIGN } from "./fixtures";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const ROUND_ID = "0r000000-0000-7000-8000-0000000000d1";
const PROJECT_ID = "0p000000-0000-7000-8000-0000000000d9";
const ROUND = {
  id: ROUND_ID,
  projectId: PROJECT_ID,
  projectName: "Bộ ly Cà phê An",
  customerId: CUSTOMER_ID,
  submittedBy: CUSTOMER_ID,
  submittedAt: "2026-12-14T02:00:00Z",
  designs: [{ designId: PENDING_DESIGN.id, design: PENDING_DESIGN, roundState: "PENDING_REVIEW" }],
};
const SUMMARY = {
  projectId: PROJECT_ID,
  projectName: "Bộ ly Cà phê An",
  customerId: CUSTOMER_ID,
  withCustomer: 1,
  waitingForSales: 2,
  designs: [
    {
      designId: PENDING_DESIGN.id,
      name: "Ly 12oz",
      status: "APPROVED",
      stage: "APPROVED",
      methodCode: "SCREEN",
      methodName: "In lụa",
      layout: "ONE_SIDE",
      machineColourCount: 2,
      confirmedColourCount: 3,
      confirmedPlateCount: 4,
      reviewFlagCount: 1,
      fileRoles: ["PRINT_READY", "TECHNICAL_SPEC"],
      sourceFileCount: 2,
    },
  ],
  byMethod: [
    {
      methodCode: "SCREEN",
      methodName: "In lụa",
      designs: 1,
      byStage: { WITH_CUSTOMER: 0, WAITING_FOR_SALES: 0, WAITING_FOR_REVIEW: 0, APPROVED: 1 },
      reviewFlags: 1,
      sourceFiles: 2,
    },
  ],
};

function open(summary: () => unknown) {
  mockApi("PRODUCTION_COORDINATOR", {
    get: {
      [`/design-review-rounds/${ROUND_ID}`]: () => ROUND,
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      [`/design-projects/${PROJECT_ID}/print-summary`]: summary,
    },
  });
  renderScreen(
    <ReviewRoundDetail roundId={ROUND_ID} artworkOf={noDialog} />,
    "PRODUCTION_COORDINATOR",
  );
}

describe("Tổng hợp in theo dự án", () => {
  it("số bản ở khách / chờ Sale; bảng theo cách in; số màu đã xác nhận kèm số máy đếm", async () => {
    open(() => SUMMARY);
    const panel = await screen.findByRole("region", { name: "Tổng hợp in theo dự án" });
    expect(within(panel).getByText(/Còn 1 bản ở khách, 2 bản chờ Sale/)).toBeInTheDocument();
    expect(within(panel).getByText("3 (máy đếm 2)")).toBeInTheDocument();
    expect(within(panel).getByText("In lụa · Một mặt")).toBeInTheDocument();
    expect(
      within(panel).getByText("File mô tả thiết kế, File đặc tả thiết kế"),
    ).toBeInTheDocument();
  });

  it.each([
    [{ withCustomer: 0, waitingForSales: 2 }, "Còn 2 bản chờ Sale, chưa tới lượt Điều phối."],
    [{ withCustomer: 1, waitingForSales: 0 }, "Còn 1 bản ở khách, chưa tới lượt Điều phối."],
    [{ withCustomer: 0, waitingForSales: 0 }, "Mọi bản của dự án đã tới bước Điều phối."],
  ])("chỉ nói những bản còn ở bước trước: %o", async (counts, text) => {
    open(() => ({ ...SUMMARY, ...counts }));
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it("không đọc được (404) → báo trong khối, trang vẫn dùng được", async () => {
    open(() => {
      throw apiError(404, "NOT_FOUND");
    });
    expect(await screen.findByText("Không đọc được tổng hợp in của dự án.")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Thiết kế trong vòng" })).toBeInTheDocument();
  });
});
