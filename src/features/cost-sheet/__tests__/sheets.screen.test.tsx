import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { addDays, todayIso } from "@/lib/date-range";
import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";

import { CostSheetDetail } from "../components/detail/CostSheetDetail";
import { CostSheetList } from "../components/sheet-list/CostSheetList";
import {
  GRANTS,
  historicSheet,
  OLD_SHEET_ID,
  oldBand,
  oldSheet,
  SHEET_ID,
  sheet,
} from "./fixtures";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const DETAIL = `/cost-sheets/${SHEET_ID}`;
const NO_COMPARISON = { current: { customerSkuId: "x", sku: sheet.sku } };

afterEach(() => vi.restoreAllMocks());

const paramsOf = (get: ReturnType<typeof mockApi>["get"], url: string) => {
  const call = get.mock.calls.findLast(([u]) => u === url);
  return (call?.[1] as { params: URLSearchParams }).params;
};

describe("Giá vốn — danh sách", () => {
  it("URL filters go to the BE as its params; a row shows its one cost, the band's two prices, request and state", async () => {
    const { get } = mockApi(
      "ACCOUNTANT",
      { get: { "/cost-sheets": () => bePage([sheet]) } },
      { extra: GRANTS.ACCOUNTANT },
    );
    renderScreen(
      <CostSheetList />,
      "ACCOUNTANT",
      "?sku=ly&state=EXPIRED&expiring=15&own=true&layer=SKU&type=pt-1&request=r-1",
    );
    expect(await screen.findByText(sheet.sku)).toBeInTheDocument();
    const params = paramsOf(get, "/cost-sheets");
    expect(Object.fromEntries(params)).toMatchObject({
      sku: "ly",
      state: "EXPIRED",
      expiringWithinDays: "15",
      hasOwnBand: "true",
      layer: "SKU",
      printProductTypeId: "pt-1",
      pricingRequestId: "r-1",
    });
    const row = screen.getByText(sheet.sku).closest("tr") as HTMLElement;
    expect(within(row).getByText("Còn hiệu lực")).toBeInTheDocument();
    expect(row.textContent).toMatch(/1\.000\s*₫/);
    // Floor and suggested price the BE worked out from that cost, so neither needs the sheet opened
    expect(within(row).getByText(/^1\.150\s*₫$/)).toBeInTheDocument();
    expect(within(row).getByText(/^Đề xuất 1\.300\s*₫$/)).toBeInTheDocument();
    // "Khung" is off by default: its filter moved to those prices' header, and the filter on the URL still has its chip
    expect(screen.queryByRole("columnheader", { name: /^Khung/ })).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("columnheader", { name: /Giá sàn/ })).getByRole("button", {
        name: /Lọc khung/,
      }),
    ).toBeInTheDocument();
    expect(row.textContent).not.toMatch(/Từ \d+ thùng/);
    expect(within(row).getByText("YCG-20261221-0001")).toBeInTheDocument();
  });

  it("an old per-SKU sheet still lists its breaks, read only", async () => {
    mockApi(
      "ACCOUNTANT",
      { get: { "/cost-sheets": () => bePage([historicSheet]) } },
      { extra: GRANTS.ACCOUNTANT },
    );
    renderScreen(<CostSheetList />, "ACCOUNTANT");
    const row = (await screen.findByText(historicSheet.sku)).closest("tr") as HTMLElement;
    expect(row.textContent).toMatch(/Từ 20 thùng: 1\.000\s*₫/);
    expect(row.textContent).toMatch(/Từ 50 thùng: 900\s*₫/);
    // One pair of prices per break, in the same order as the costs
    expect(row.textContent).toMatch(/1\.150\s*₫ · 1\.300\s*₫/);
  });

  it("the state filter offers only what the list can return (no 'Đã thay')", async () => {
    mockApi(
      "SALES_MANAGER",
      { get: { "/cost-sheets": () => bePage([sheet]) } },
      { extra: GRANTS.SALES_MANAGER },
    );
    renderScreen(<CostSheetList />, "SALES_MANAGER");
    await screen.findByText(sheet.sku);
    await userEvent.click(screen.getByRole("button", { name: "Lọc trạng thái" }));
    expect(await screen.findByText("Hết hạn")).toBeInTheDocument();
    expect(screen.queryByText("Đã thay")).not.toBeInTheDocument();
  });

  it("nobody creates a sheet here, not even the Accountant (costs are entered on a request)", async () => {
    mockApi(
      "ACCOUNTANT",
      { get: { "/cost-sheets": () => bePage([]) } },
      { extra: GRANTS.ACCOUNTANT },
    );
    renderScreen(<CostSheetList />, "ACCOUNTANT", "?create=LY-12OZ-XANH");
    await screen.findByText("Chưa có giá vốn");
    expect(screen.queryByRole("button", { name: /Tạo mới/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("Sales Staff have no cost sheets at all", async () => {
    mockApi("SALES_STAFF", {}, { extra: GRANTS.SALES_STAFF });
    renderScreen(<CostSheetList />, "SALES_STAFF");
    await waitFor(() => expect(screen.queryByText(sheet.sku)).not.toBeInTheDocument());
    expect(
      (await screen.findAllByText(/không có quyền|chưa được cấp quyền/i)).length,
    ).toBeGreaterThan(0);
  });
});

describe("Giá vốn — chi tiết, gating by role", () => {
  const routes = (extra: Record<string, () => unknown> = {}) => ({
    [DETAIL]: () => sheet,
    [`${DETAIL}/comparison`]: () => NO_COMPARISON,
    ...extra,
  });

  it("shows the one cost with its floor and suggested ('Cộng x% · Biên y%') and its request", async () => {
    mockApi("PRODUCTION_COORDINATOR", { get: routes() }, { extra: GRANTS.PRODUCTION_COORDINATOR });
    renderScreen(<CostSheetDetail id={SHEET_ID} />, "PRODUCTION_COORDINATOR");
    expect(await screen.findByRole("heading", { name: sheet.sku })).toBeInTheDocument();
    expect(screen.getAllByText("Cộng 15% · Biên 13,04%").length).toBe(1);
    expect(screen.getByText("YCG-20261221-0001")).toBeInTheDocument();
    expect(screen.queryByText("Mức số thùng (bảng cũ)")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Gia hạn" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Đặt khung riêng" })).not.toBeInTheDocument();
  });

  it("'Nguồn' names the source sheet by its request number, else its SKU, and opens that sheet", async () => {
    const source = { id: OLD_SHEET_ID, sku: "SKU-NGUON" };
    const reused = {
      ...sheet,
      origin: "REUSED",
      sourceSheet: {
        ...source,
        pricingRequestId: "0193a000-0000-7000-8000-000000000102",
        pricingRequestNumber: "YCG-20261221-0023",
      },
    };
    mockApi(
      "ACCOUNTANT",
      { get: routes({ [DETAIL]: () => reused }) },
      { extra: GRANTS.ACCOUNTANT },
    );
    const { unmount } = renderScreen(<CostSheetDetail id={SHEET_ID} />, "ACCOUNTANT");
    expect(await screen.findByRole("link", { name: "YCG-20261221-0023" })).toHaveAttribute(
      "href",
      `/admin/cost-sheets/${OLD_SHEET_ID}`,
    );
    unmount();

    const oldSource = {
      ...sheet,
      origin: "EXTENDED",
      sourceSheet: { ...source, pricingRequestId: null, pricingRequestNumber: null },
    };
    mockApi(
      "ACCOUNTANT",
      { get: routes({ [DETAIL]: () => oldSource }) },
      { extra: GRANTS.ACCOUNTANT },
    );
    renderScreen(<CostSheetDetail id={SHEET_ID} />, "ACCOUNTANT");
    expect(await screen.findByRole("link", { name: "SKU-NGUON" })).toHaveAttribute(
      "href",
      `/admin/cost-sheets/${OLD_SHEET_ID}`,
    );
  });

  it("an old per-SKU sheet opens read only with its breaks and no action", async () => {
    const id = historicSheet.id;
    mockApi(
      "ACCOUNTANT",
      {
        get: {
          [`/cost-sheets/${id}`]: () => historicSheet,
          [`/cost-sheets/${id}/comparison`]: () => NO_COMPARISON,
        },
      },
      { extra: [...GRANTS.ACCOUNTANT, ...GRANTS.SALES_MANAGER] },
    );
    renderScreen(<CostSheetDetail id={id} />, "ACCOUNTANT");
    expect((await screen.findAllByText("Mức số thùng (bảng cũ)")).length).toBeGreaterThan(0);
    expect(screen.getByText("Bảng cũ theo SKU, chỉ đọc.")).toBeInTheDocument();
    expect(screen.getAllByText("Cộng 15% · Biên 13,04%").length).toBe(2);
    expect(screen.queryByRole("button", { name: "Gia hạn" })).not.toBeInTheDocument();
  });

  it("Accountant: no 'Gia hạn' while the cost still has a month to run", async () => {
    const fresh = { ...sheet, validUntil: addDays(todayIso(), 30) };
    mockApi("ACCOUNTANT", { get: routes({ [DETAIL]: () => fresh }) }, { extra: GRANTS.ACCOUNTANT });
    renderScreen(<CostSheetDetail id={SHEET_ID} />, "ACCOUNTANT");
    expect(await screen.findByRole("heading", { name: sheet.sku })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Gia hạn" })).not.toBeInTheDocument();
  });

  it("Accountant: 'Gia hạn' sends the sheet's version; 409 superseded offers the sheet in force", async () => {
    const { post } = mockApi(
      "ACCOUNTANT",
      {
        get: routes({ [DETAIL]: () => ({ ...sheet, validUntil: addDays(todayIso(), 5) }) }),
        post: {
          [`${DETAIL}/extension`]: () => {
            throw apiError(409, "COST_SHEET_SUPERSEDED", undefined, "Giá vốn này đã được thay", {
              activeSheetId: "newer-sheet",
            });
          },
        },
      },
      { extra: GRANTS.ACCOUNTANT },
    );
    renderScreen(<CostSheetDetail id={SHEET_ID} />, "ACCOUNTANT");
    await userEvent.click(await screen.findByRole("button", { name: "Gia hạn" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Gia hạn" }));
    expect(post).toHaveBeenCalledWith(`${DETAIL}/extension`, { version: 3 });
    expect(await within(dialog).findByText(/Giá vốn này đã được thay/)).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: "Mở bảng đang dùng" })).toHaveAttribute(
      "href",
      "/admin/cost-sheets/newer-sheet",
    );
  });

  it("Sales Manager: the BE's MARGIN_OVERRIDE_REASON_REQUIRED lands on the reason; 'Giữ như bảng trước' sends the old band", async () => {
    let attempt = 0;
    const { put } = mockApi(
      "SALES_MANAGER",
      {
        get: routes({ [`/customer-skus/${sheet.sku}/cost-sheets`]: () => [sheet, oldSheet] }),
        put: {
          [`${DETAIL}/margin-override`]: () => {
            attempt += 1;
            if (attempt === 1)
              throw apiError(
                400,
                "MARGIN_OVERRIDE_REASON_REQUIRED",
                { reason: "x" },
                "Khung giá riêng của SKU phải ghi lý do",
              );
            return {
              ...sheet,
              override: { ...oldBand, id: "band-new", keptFromOverrideId: oldBand.id },
            };
          },
        },
      },
      { extra: GRANTS.SALES_MANAGER },
    );
    renderScreen(<CostSheetDetail id={SHEET_ID} />, "SALES_MANAGER");
    await userEvent.click(await screen.findByRole("button", { name: "Đặt khung riêng" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Lý do"), "Khách chiến lược");
    await userEvent.click(within(dialog).getByRole("button", { name: "Lưu khung" }));
    expect(
      await within(dialog).findByText("Khung giá riêng của SKU phải ghi lý do"),
    ).toBeInTheDocument();
    expect(put.mock.calls[0]?.[1]).toMatchObject({
      minMarkupPercent: 15,
      targetMarkupPercent: 30,
      reason: "Khách chiến lược",
    });
    expect(put.mock.calls[0]?.[1]).not.toHaveProperty("version");
    await userEvent.click(within(dialog).getByRole("button", { name: "Giữ như bảng trước" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Lưu khung" }));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
    expect(put.mock.calls[1]?.[1]).toEqual({
      reason: "Khách chiến lược",
      keptFromOverrideId: oldBand.id,
    });
    expect(OLD_SHEET_ID).toBe(oldSheet.id);
  });
});

describe("Giá vốn — chi tiết, customer history slot (survey C6)", () => {
  it("the page's slot gets the SKU's customer and the SKU", async () => {
    mockApi(
      "SALES_MANAGER",
      { get: { [DETAIL]: () => sheet, [`${DETAIL}/comparison`]: () => NO_COMPARISON } },
      { extra: GRANTS.SALES_MANAGER },
    );
    const slot = vi.fn(() => <p>history slot</p>);
    renderScreen(<CostSheetDetail id={SHEET_ID} customerHistorySlot={slot} />, "SALES_MANAGER");
    expect(await screen.findByText("history slot")).toBeVisible();
    expect(slot).toHaveBeenCalledWith({ customerId: sheet.customerId, skus: [sheet.sku] });
  });
});
