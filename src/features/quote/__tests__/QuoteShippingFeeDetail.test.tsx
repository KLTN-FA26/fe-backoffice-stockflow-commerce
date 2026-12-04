/**
 * Pricing round 2 items 5 and 11 on the quote detail: the SKUs without carton measures (INCOMPLETE) with who fixes them
 * and a link to the product list, and per batch the fee computed beside what the trip charges plus the rounding difference.
 */
import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QUOTE_ACCEPTED } from "../__fixtures__/quote-ds02";
import { QuoteShippingFeeDetail } from "../components/pricing/QuoteShippingFeeDetail";
import { quoteDtoSchema } from "../schemas";
import { mockApi, renderScreen } from "@/test/api-screen";

afterEach(() => vi.restoreAllMocks());

const ROAD = {
  revision: 2,
  sent: true,
  status: "ROAD",
  km: 25.4,
  bandCode: "B2",
  batches: [{ batchNo: 1, volumeM3: 4.8, fee: 480_000, chargedFee: 486_000 }],
  distanceFee: 480_000,
  shippingFee: 486_000,
  roundingDifference: 6_000,
};
const INCOMPLETE = {
  revision: 1,
  sent: false,
  status: "INCOMPLETE",
  km: 25.4,
  bandCode: "B2",
  batches: [],
  distanceFee: null,
  shippingFee: null,
  unmeasuredSkus: ["LY-A-12OZ", "LY-B-16OZ"],
};

const quoteWith = (shippingFeeDetail: unknown) =>
  quoteDtoSchema.parse({ ...QUOTE_ACCEPTED, shippingFeeDetail });

describe("Chi tiết phí vận chuyển theo khoảng cách trên báo giá", () => {
  it("mỗi đợt: phí tính được bên cạnh số thu khách; chênh do làm tròn", async () => {
    mockApi("SALES_STAFF", {});
    renderScreen(<QuoteShippingFeeDetail quote={quoteWith(ROAD)} />, "SALES_STAFF");
    const table = await screen.findByRole("table");
    expect(within(table).getByRole("columnheader", { name: "Thu khách" })).toBeVisible();
    const row = within(table).getByRole("row", { name: /Đợt 1/ });
    expect(row).toHaveTextContent(/480\.000/);
    expect(row).toHaveTextContent(/486\.000/);
    const rounding = screen.getByText("Chênh do làm tròn cước / thùng lên").parentElement;
    expect(rounding).toHaveTextContent(/6\.000/);
  });

  it("INCOMPLETE: nêu SKU thiếu kích thước thùng, ai bổ sung, chặn gửi; link tới sản phẩm cho người có quyền", async () => {
    mockApi("SALES_STAFF", {}, { extra: ["product-products:VIEW_PAGE"] });
    renderScreen(<QuoteShippingFeeDetail quote={quoteWith(INCOMPLETE)} />, "SALES_STAFF");
    expect(
      await screen.findByText("SKU chưa có kích thước thùng: LY-A-12OZ, LY-B-16OZ."),
    ).toBeVisible();
    expect(
      screen.getByText("Chưa gửi báo giá được khi còn SKU thiếu kích thước thùng."),
    ).toBeVisible();
    const link = await screen.findByRole("link", {
      name: "Tìm LY-A-12OZ trong danh sách sản phẩm",
    });
    expect(link.getAttribute("href")).toContain("productQ=LY-A-12OZ");
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("INCOMPLETE, không có quyền xem sản phẩm: vẫn nêu SKU, không có link", async () => {
    mockApi("SALES_STAFF", {});
    renderScreen(<QuoteShippingFeeDetail quote={quoteWith(INCOMPLETE)} />, "SALES_STAFF");
    expect(
      await screen.findByText("SKU chưa có kích thước thùng: LY-A-12OZ, LY-B-16OZ."),
    ).toBeVisible();
    expect(screen.queryByRole("link", { name: /Tìm LY-A-12OZ/ })).toBeNull();
  });
});
