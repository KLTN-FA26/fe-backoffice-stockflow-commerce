import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASSISTANT_API, ASSISTANT_PERMISSIONS } from "@/constants/assistant";

import { ApiError } from "@/lib/api/error";
import { formatMoney } from "@/lib/format/money";

import { priceReviewFixture } from "../../../__fixtures__/contract";
import { assistantCalls, mockAssistantApi, renderAssistant } from "../../../__fixtures__/render";
import { PriceReviewPanel } from "../PriceReviewPanel";

import type { PermissionCode } from "@/lib/auth/me-permissions";

afterEach(() => vi.restoreAllMocks());

/** Chữ trên DOM đã chuẩn hoá khoảng trắng (NBSP của `Intl` → dấu cách). */
const money = (amount: number) => formatMoney(amount).replace(/\s/g, " ");

const QUOTE = priceReviewFixture.quoteId;
const URL = ASSISTANT_API.priceReview(QUOTE);
const TITLE = "Soát giá (trợ lý)";
const APPROVER: PermissionCode[] = [ASSISTANT_PERMISSIONS.priceReview];

function setup(
  handler: () => unknown = () => priceReviewFixture,
  permissions: readonly PermissionCode[] = APPROVER,
  flag = true,
) {
  const spy = mockAssistantApi(permissions, { get: { [URL]: handler } });
  renderAssistant(<PriceReviewPanel quoteId={QUOTE} />, { flag });
  return spy;
}

describe("PriceReviewPanel (contract §1.4)", () => {
  it("bảng theo dòng: giá báo, giá sàn, giá đề xuất, giá bán gần nhất (ngày, số đơn), chênh lệch so với tham chiếu, cờ", async () => {
    setup();
    const section = await screen.findByRole("region", { name: TITLE });
    // B2.4: no customer price or standard price column any more
    expect(within(section).queryByText("Giá riêng khách")).not.toBeInTheDocument();
    expect(within(section).queryByText("Giá chuẩn")).not.toBeInTheDocument();
    const table = await within(section).findByRole("table");
    // BE `bandAsOf` TODAY: a draft is read against today's band
    expect(within(section).getByText(/Gợi ý của trợ lý · Khung hôm nay/)).toBeInTheDocument();
    const rows = within(table).getAllByRole("row");
    const first = rows.find((row) => within(row).queryByText("CUP-PP-12OZ-MP"));
    expect(first).toBeDefined();
    const cells = within(first as HTMLElement);
    expect(cells.getByText(money(950))).toBeInTheDocument();
    expect(cells.getByText(money(960))).toBeInTheDocument();
    expect(cells.getByText(money(1000))).toBeInTheDocument();
    expect(cells.getByText(money(980))).toBeInTheDocument();
    expect(first).toHaveTextContent("02/10/2026 · SO-20261002-0010");
    // Số đơn là mã → font mono riêng
    expect(cells.getByText("SO-20261002-0010").className).toContain("font-mono");
    expect(cells.getByText("-5%")).toBeInTheDocument();
    expect(cells.getByText("Giá đề xuất")).toBeInTheDocument();
    expect(cells.getByText("Dưới giá sàn")).toBeInTheDocument();
    expect(cells.getByText("Thấp hơn giá tham chiếu")).toBeInTheDocument();
    // Dòng chưa có giá: "—", cờ NOT_PRICED
    const second = rows.find((row) => within(row).queryByText("LID-PP-90"));
    expect(within(second as HTMLElement).getByText("Chưa có giá")).toBeInTheDocument();
    expect(within(second as HTMLElement).getByText("Chưa có giá vốn")).toBeInTheDocument();
    // Cờ của cả báo giá
    expect(within(section).getByRole("group", { name: "Cờ của báo giá" })).toHaveTextContent(
      "Khách có công nợ quá hạn",
    );
  });

  it("credit khác null → khối tín dụng", async () => {
    setup();
    const credit = await screen.findByRole("region", { name: "Tín dụng của khách" });
    expect(within(credit).getByText(money(500_000_000))).toBeInTheDocument();
    expect(within(credit).getByText("20/11/2026")).toBeInTheDocument();
  });

  it("credit null (thiếu customer-credit-profiles:READ) → không có khối tín dụng", async () => {
    setup(() => ({ ...priceReviewFixture, credit: null }));
    await screen.findByRole("table");
    expect(screen.queryByRole("region", { name: "Tín dụng của khách" })).not.toBeInTheDocument();
  });

  it("lỗi 5xx → câu báo + Thử lại", async () => {
    setup(() => {
      throw new ApiError(500, "INTERNAL_ERROR", "");
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("Không tải được dữ liệu của trợ lý");
  });

  it("403 → khối tự ẩn", async () => {
    const { get } = setup(() => {
      throw new ApiError(403, "FORBIDDEN", "Access denied");
    });
    await waitFor(() => {
      expect(assistantCalls(get)).toBe(1);
      expect(screen.queryByLabelText("Đang soát giá")).not.toBeInTheDocument();
    });
    expect(screen.queryByRole("region", { name: TITLE })).not.toBeInTheDocument();
  });

  it.each<[string, PermissionCode[], number]>([
    ["Sale (chỉ sales-quotes:READ)", ["sales-quotes:READ"], 0],
    ["Kế toán", ["payment-installments:READ"], 0],
    ["Sales Manager (APPROVE)", APPROVER, 1],
  ])("phân quyền: %s → %i lệnh gọi", async (_name, permissions, calls) => {
    const { get } = setup(() => priceReviewFixture, permissions);
    if (calls > 0) await screen.findByRole("region", { name: TITLE });
    else await waitFor(() => expect(get).toHaveBeenCalled());
    expect(assistantCalls(get)).toBe(calls);
  });

  it("cờ tắt: không render, không lệnh mạng", async () => {
    const { get } = setup(() => priceReviewFixture, APPROVER, false);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole("region", { name: TITLE })).not.toBeInTheDocument();
    expect(assistantCalls(get)).toBe(0);
  });
});
