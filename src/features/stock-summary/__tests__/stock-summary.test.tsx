import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { STOCK_SUMMARY_PERMISSIONS } from "@/constants/permissions";
import { presetPeriodRange } from "@/lib/finance-period";
import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";

import { StockSummaryReport } from "..";
import { STOCK_SUMMARY_LABELS } from "../labels";
import { stockSummaryLinePageSchema, stockSummaryResponseSchema } from "../schemas";
import { stockSummaryQuery } from "../selectors";

import type { PermissionCode } from "@/lib/auth/me-permissions";

const files = vi.hoisted(() => ({
  getFile: vi.fn(async () => ({ blob: new Blob(), fileName: "x.xlsx" })),
  saveFile: vi.fn(),
}));
vi.mock("@/lib/api/file-download", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/file-download")>()),
  getFile: files.getFile,
  saveFile: files.saveFile,
}));

afterEach(() => {
  vi.restoreAllMocks();
  files.getFile.mockClear();
});

const READ: PermissionCode[] = [STOCK_SUMMARY_PERMISSIONS.viewPage, STOCK_SUMMARY_PERMISSIONS.read];
const ALL: PermissionCode[] = [...READ, STOCK_SUMMARY_PERMISSIONS.export];
const URL_FILTER =
  "?from=2026-11-01&to=2026-11-28&warehouseId=wh-1&customerId=cus-1&sku=LY-500&includeZero=true";
const m = (units: number, cartons?: number) => (cartons == null ? { units } : { units, cartons });

const row = {
  warehouseId: "wh-1",
  warehousePrefix: "HCM",
  warehouseName: "Kho Thủ Đức",
  sku: "LY-500",
  ownerId: "cus-1",
  ownerCode: "KH-001",
  ownerName: "Công ty An Phát",
  unitsPerCarton: 50,
  opening: m(500, 10),
  received: m(1000, 20),
  returned: m(0, 0),
  putBack: m(0, 0),
  picked: m(1025),
  adjustedIn: m(0, 0),
  adjustedOut: m(0, 0),
  otherIn: m(0, 0),
  otherOut: m(0, 0),
  closing: m(475),
  // BE gửi mã (NONE | NO_CARTON_UNIT | NOT_WHOLE_CARTONS), không phải câu chữ
  cartonNote: "NOT_WHOLE_CARTONS",
};
const report = (rows: unknown[]) => ({ from: "2026-11-01", to: "2026-11-28", rows: bePage(rows) });
const params = (spy: ReturnType<typeof mockApi>["get"], url: string) =>
  spy.mock.calls
    .filter(([called]) => called === url)
    .map(([, config]) => Object.fromEntries((config as { params: URLSearchParams }).params));

describe("Xuất–nhập–tồn — tham số (thuần)", () => {
  it("chỉ gửi bộ lọc đang bật; xuất Excel không có page/size", () => {
    const filter = { from: "2026-11-01", to: "2026-11-28", sku: "A", includeZero: true };
    expect(Object.fromEntries(stockSummaryQuery(filter))).toEqual({
      from: "2026-11-01",
      to: "2026-11-28",
      sku: "A",
      includeZero: "true",
    });
    expect(stockSummaryQuery(filter, { page: 2, size: 15 }).get("page")).toBe("2");
  });
});

describe("Xuất–nhập–tồn — schema khớp DTO của BE (StockSummaryResponse, StockSummaryLine)", () => {
  const without = (key: string) =>
    Object.fromEntries(Object.entries(row).filter(([k]) => k !== key));

  it("mười cột, units và cartonNote là bắt buộc: thiếu một cột → parse lỗi, không hiện 0", () => {
    expect(stockSummaryResponseSchema.safeParse(report([row])).success).toBe(true);
    for (const key of ["picked", "closing", "cartonNote", "sku"])
      expect(stockSummaryResponseSchema.safeParse(report([without(key)])).success, key).toBe(false);
    expect(
      stockSummaryResponseSchema.safeParse(report([{ ...row, picked: { cartons: 2 } }])).success,
    ).toBe(false);
  });

  it("nhãn kho / khách và số thùng BE bỏ khi null → vẫn đọc được; cartonNote lạ → UNKNOWN", () => {
    const bare = { ...without("ownerName"), warehouseId: undefined, cartonNote: "LATER_CODE" };
    const parsed = stockSummaryResponseSchema.parse(report([bare])).items[0];
    expect(parsed?.picked).toEqual({ units: 1025, cartons: null });
    expect(parsed?.cartonNote).toBe("UNKNOWN");
  });

  it("dòng sổ R-1 thiếu movementType / referenceType → parse lỗi", () => {
    const line = {
      movementId: "mv-1",
      occurredAt: "2026-11-10T03:00:00Z",
      column: "PICKED",
      movementType: "PICK",
      units: 50,
      referenceType: "PICK_LINE",
      referenceId: "pl-1",
    };
    expect(stockSummaryLinePageSchema.safeParse(bePage([line])).success).toBe(true);
    for (const key of ["movementType", "referenceType", "units"]) {
      const broken = Object.fromEntries(Object.entries(line).filter(([k]) => k !== key));
      expect(stockSummaryLinePageSchema.safeParse(bePage([broken])).success, key).toBe(false);
    }
  });
});

describe("Xuất–nhập–tồn — màn (§E9)", () => {
  it("không có gì trên URL → Tháng này (chủ dự án chốt 25/12: mọi báo cáo mở ra như nhau); chọn kỳ khác vẫn được", async () => {
    const api = mockApi(
      "ACCOUNTANT",
      { get: { "/reports/stock-summary": () => report([row]) } },
      { extra: READ },
    );
    renderScreen(<StockSummaryReport />, "ACCOUNTANT", "?page=2");
    await screen.findByText("LY-500");
    expect(screen.getByRole("radio", { name: "Tháng này" })).toBeChecked();
    expect(params(api.get, "/reports/stock-summary")[0]).toEqual({
      ...presetPeriodRange("month"),
      page: "1",
      size: "15",
    });
    await userEvent.click(screen.getByRole("radio", { name: "Hôm nay" }));
    await waitFor(() =>
      expect(params(api.get, "/reports/stock-summary").at(-1)).toEqual({
        ...presetPeriodRange("today"),
        page: "0",
        size: "15",
      }),
    );
  });

  it("cartonNote NONE → không có chú thích số thùng", async () => {
    mockApi(
      "ACCOUNTANT",
      { get: { "/reports/stock-summary": () => report([{ ...row, cartonNote: "NONE" }]) } },
      { extra: READ },
    );
    renderScreen(<StockSummaryReport />, "ACCOUNTANT", URL_FILTER);
    const tr = (await screen.findByText("LY-500")).closest("tr") as HTMLElement;
    expect(within(tr).queryByRole("button")).not.toBeInTheDocument();
  });

  it("Kế toán đủ quyền: gọi BE đúng bộ lọc trên URL, hiện cái + thùng và ghi chú thùng lẻ", async () => {
    const api = mockApi(
      "ACCOUNTANT",
      { get: { "/reports/stock-summary": () => report([row]) } },
      { extra: ALL },
    );
    renderScreen(<StockSummaryReport />, "ACCOUNTANT", URL_FILTER);
    const sku = await screen.findByText("LY-500");
    const tr = sku.closest("tr") as HTMLElement;
    expect(within(tr).getByText("HCM · Kho Thủ Đức")).toBeInTheDocument();
    expect(within(tr).getByText("Công ty An Phát")).toBeInTheDocument();
    // The unit is in the header ("Tồn đầu (cái)"), not after every figure
    expect(within(tr).getByText("1.025")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Tồn đầu (cái)" })).toBeInTheDocument();
    expect(within(tr).getByText("20 thùng")).toBeInTheDocument();
    expect(
      within(tr).getByRole("button", { name: STOCK_SUMMARY_LABELS.cartonNote.NOT_WHOLE_CARTONS }),
    ).toBeInTheDocument();
    expect(params(api.get, "/reports/stock-summary")[0]).toEqual({
      from: "2026-11-01",
      to: "2026-11-28",
      warehouseId: "wh-1",
      customerId: "cus-1",
      sku: "LY-500",
      includeZero: "true",
      page: "0",
      size: "15",
    });
  });

  it("có quyền EXPORT → nút Xuất Excel gửi cả bộ lọc (không theo trang)", async () => {
    mockApi(
      "ACCOUNTANT",
      { get: { "/reports/stock-summary": () => report([row]) } },
      { extra: ALL },
    );
    renderScreen(<StockSummaryReport />, "ACCOUNTANT", URL_FILTER);
    await userEvent.click(await screen.findByRole("button", { name: /Xuất Excel/ }));
    await waitFor(() => expect(files.getFile).toHaveBeenCalledTimes(1));
    const [path] = files.getFile.mock.calls[0] as unknown as [string];
    const [base, query] = path.split("?");
    expect(base).toBe("/reports/stock-summary/export");
    expect(Object.fromEntries(new URLSearchParams(query))).toEqual({
      from: "2026-11-01",
      to: "2026-11-28",
      warehouseId: "wh-1",
      customerId: "cus-1",
      sku: "LY-500",
      includeZero: "true",
    });
    await waitFor(() => expect(files.saveFile).toHaveBeenCalled());
  });

  it("Quản lý kinh doanh chỉ VIEW_PAGE + READ → xem được, không có nút Xuất Excel", async () => {
    mockApi(
      "SALES_MANAGER",
      { get: { "/reports/stock-summary": () => report([row]) } },
      { extra: READ },
    );
    renderScreen(<StockSummaryReport />, "SALES_MANAGER");
    expect(await screen.findByText("LY-500")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Xuất Excel/ })).not.toBeInTheDocument();
  });

  it("Sale (không có quyền báo cáo) → bị chặn, không gọi BE", async () => {
    const api = mockApi("SALES_STAFF", { get: { "/reports/stock-summary": () => report([row]) } });
    renderScreen(<StockSummaryReport />, "SALES_STAFF");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(params(api.get, "/reports/stock-summary")).toHaveLength(0);
  });

  it("khoảng ngày quá 366 ngày → cảnh báo, không gọi BE, không cho xuất", async () => {
    const api = mockApi(
      "WAREHOUSE_MANAGER",
      { get: { "/reports/stock-summary": () => report([row]), "/warehouses": () => bePage([]) } },
      { extra: ALL },
    );
    renderScreen(<StockSummaryReport />, "WAREHOUSE_MANAGER", "?from=2025-01-01&to=2026-11-28");
    expect(await screen.findByText("Khoảng tối đa 366 ngày.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Xuất Excel/ })).toBeDisabled();
    expect(params(api.get, "/reports/stock-summary")).toHaveLength(0);
  });

  it("bấm một dòng → ngăn chi tiết đọc R-1 với kho + SKU + kỳ của dòng", async () => {
    const line = {
      movementId: "mv-1",
      occurredAt: "2026-11-10T03:00:00Z",
      column: "PICKED",
      movementType: "PICK",
      lpn: "LPN-0001",
      units: 50,
      fromLocation: "A-01-01",
      referenceType: "PICK_LINE",
      referenceId: "pl-1",
      orderId: "ord-1",
      orderNumber: "SO-20261110-0001",
    };
    const api = mockApi(
      "ACCOUNTANT",
      {
        get: {
          "/reports/stock-summary": () => report([row]),
          "/reports/stock-summary/lines": () => bePage([line]),
        },
      },
      { extra: READ },
    );
    renderScreen(<StockSummaryReport />, "ACCOUNTANT", "?from=2026-11-01&to=2026-11-28");
    await userEvent.click(await screen.findByText("LY-500"));
    expect(await screen.findByText("LPN-0001")).toBeInTheDocument();
    expect(screen.getByText("Xuất lấy hàng", { selector: "td *, td" })).toBeInTheDocument();
    // Kế toán không mở được trang đơn → số đơn là chữ, không phải link
    expect(screen.getByText("SO-20261110-0001").closest("a")).toBeNull();
    expect(params(api.get, "/reports/stock-summary/lines")[0]).toEqual({
      warehouseId: "wh-1",
      sku: "LY-500",
      from: "2026-11-01",
      to: "2026-11-28",
      page: "0",
      size: "15",
    });
  });

  it("dòng không gắn đơn → cột Đơn hiện loại biến động bằng tiếng Việt (mã lạ: nguyên mã) — BO1-11", async () => {
    const base = {
      occurredAt: "2026-11-10T03:00:00Z",
      column: "PICKED",
      units: 50,
      fromLocation: "A-01-01",
      referenceType: "PICK_LINE",
      referenceId: "pl-1",
    };
    mockApi(
      "ACCOUNTANT",
      {
        get: {
          "/reports/stock-summary": () => report([row]),
          "/reports/stock-summary/lines": () =>
            bePage([
              { ...base, movementId: "mv-1", movementType: "PICK", lpn: "LPN-0001" },
              { ...base, movementId: "mv-2", movementType: "NEW_KIND", lpn: "LPN-0002" },
            ]),
        },
      },
      { extra: READ },
    );
    renderScreen(<StockSummaryReport />, "ACCOUNTANT", "?from=2026-11-01&to=2026-11-28");
    await userEvent.click(await screen.findByText("LY-500"));
    expect(await screen.findByText("LPN-0001")).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Lấy hàng" })).toBeInTheDocument();
    expect(screen.queryByRole("cell", { name: "PICK" })).not.toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "NEW_KIND" })).toBeInTheDocument();
  });

  it("BE từ chối kho khác (403 OUT_OF_DATA_SCOPE) → báo không xem được kho này", async () => {
    mockApi(
      "ACCOUNTANT",
      {
        get: {
          "/reports/stock-summary": () => {
            throw apiError(403, "OUT_OF_DATA_SCOPE");
          },
        },
      },
      { extra: READ },
    );
    renderScreen(<StockSummaryReport />, "ACCOUNTANT", "?warehouseId=wh-9");
    expect(await screen.findByText("Bạn không xem được báo cáo của kho này.")).toBeInTheDocument();
  });

  it("BE trả 400 → câu của BE và nút Thử lại", async () => {
    mockApi(
      "ACCOUNTANT",
      {
        get: {
          "/reports/stock-summary": () => {
            throw apiError(400, "VALIDATION_FAILED", undefined, "Kỳ báo cáo không hợp lệ");
          },
        },
      },
      { extra: READ },
    );
    renderScreen(<StockSummaryReport />, "ACCOUNTANT");
    expect(await screen.findByText(/Kỳ báo cáo không hợp lệ/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });
});
