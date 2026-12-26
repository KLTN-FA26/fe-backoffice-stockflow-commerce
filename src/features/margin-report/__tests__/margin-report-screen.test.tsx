import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { presetPeriodRange } from "@/lib/finance-period";
import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { MarginReport } from "..";
import { MARGIN_REPORT_LABELS as L } from "@/constants/labels-margin-report";
import { MARGIN_REPORT_PERMISSIONS } from "@/constants";

import { orderRow, plateRow, quoteRow, rowsReport, summary } from "./fixtures";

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
  files.saveFile.mockClear();
});

// Seed V20270420000400: reporting-margins VIEW_PAGE + READ cho SALES_MANAGER, ACCOUNTANT, SYSTEM_ADMIN
const GRANT: PermissionCode[] = [
  MARGIN_REPORT_PERMISSIONS.viewPage,
  MARGIN_REPORT_PERMISSIONS.read,
];
const PERIOD = "?from=2026-12-01&to=2026-12-18";

const params = (spy: ReturnType<typeof mockApi>["get"], url: string) =>
  spy.mock.calls
    .filter(([called]) => called === url)
    .map(([, config]) => Object.fromEntries((config as { params: URLSearchParams }).params));

function routes(overrides: Record<string, () => unknown> = {}) {
  return {
    get: {
      "/reports/margins/quotes": () => rowsReport("QUOTES", [quoteRow]),
      "/reports/margins/orders": () => rowsReport("ORDERS", [orderRow, plateRow]),
      "/reports/margins/summary": (p: unknown) =>
        summary((p as URLSearchParams).get("basis") === "ORDERS" ? "ORDERS" : "QUOTES"),
      ...overrides,
    },
  };
}

describe("Báo cáo biên — kỳ (chủ dự án chốt 25/12: mọi báo cáo mở ra là Tháng này)", () => {
  it("không có gì trên URL → Tháng này; chọn Quý này → về trang 1 và gửi khoảng của quý", async () => {
    const api = mockApi("SALES_MANAGER", routes(), { extra: GRANT });
    renderScreen(<MarginReport />, "SALES_MANAGER", "?page=3");
    await screen.findByText("QT-20261210-0001");
    expect(screen.getByRole("radio", { name: "Tháng này" })).toBeChecked();
    expect(params(api.get, "/reports/margins/quotes")[0]).toMatchObject({
      ...presetPeriodRange("month"),
      page: "2",
    });
    await userEvent.click(screen.getByRole("radio", { name: "Quý này" }));
    await waitFor(() =>
      expect(params(api.get, "/reports/margins/quotes").at(-1)).toMatchObject({
        ...presetPeriodRange("quarter"),
        page: "0",
      }),
    );
    expect(params(api.get, "/reports/margins/summary").at(-1)).toMatchObject(
      presetPeriodRange("quarter"),
    );
  });

  it("link cũ có ngày → giữ đúng ngày đó; Bỏ bộ lọc không đụng tới kỳ", async () => {
    const api = mockApi("SALES_MANAGER", routes(), { extra: GRANT });
    renderScreen(<MarginReport />, "SALES_MANAGER", `${PERIOD}&zone=BELOW_COST`);
    await screen.findByText("QT-20261210-0001");
    expect(screen.getByRole("radio", { name: "Tuỳ chọn" })).toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: L.filters.clear }));
    await waitFor(() =>
      expect(params(api.get, "/reports/margins/quotes").at(-1)).toEqual({
        from: "2026-12-01",
        to: "2026-12-18",
        page: "0",
        size: "15",
      }),
    );
  });
});

describe("Báo cáo biên — màn", () => {
  it("Quản lý kinh doanh: bảng báo giá theo bộ lọc trên URL, số tổng, biên âm hiện đỏ như số âm", async () => {
    const api = mockApi("SALES_MANAGER", routes(), { extra: GRANT });
    renderScreen(<MarginReport />, "SALES_MANAGER", `${PERIOD}&zone=BELOW_COST&belowCostOnly=true`);
    const code = await screen.findByRole("link", { name: "QT-20261210-0001" });
    expect(code).toHaveAttribute("href", "/admin/quotes/q-1");
    const tr = code.closest("tr") as HTMLElement;
    expect(within(tr).getByText("Công ty An Phát")).toBeInTheDocument();
    expect(within(tr).getByText("10/12/2026")).toBeInTheDocument();
    expect(within(tr).getByText("Dưới giá vốn")).toBeInTheDocument();
    expect(params(api.get, "/reports/margins/quotes")[0]).toEqual({
      from: "2026-12-01",
      to: "2026-12-18",
      zone: "BELOW_COST",
      belowCostOnly: "true",
      page: "0",
      size: "15",
    });
    // Số tổng: ô Biên kèm % trên vốn, khối theo vùng có dòng dưới vốn âm, màu danger
    const zones = await screen.findByRole("region", { name: L.summary.byZone });
    const negative = within(zones).getByText(/-20\.000/);
    expect(negative).toHaveClass("text-danger");
    expect(within(zones).getByText("-10%")).toHaveClass("text-danger");
    expect(screen.getByText("Cộng 5,56% trên vốn")).toBeInTheDocument();
    const byType = screen.getByRole("region", { name: L.summary.byType });
    expect(within(byType).getByText(L.summary.noType)).toBeInTheDocument();
    expect(params(api.get, "/reports/margins/summary")[0]).toMatchObject({
      basis: "QUOTES",
      zone: "BELOW_COST",
    });
  });

  it("ô số tổng lớn: rút gọn 'triệu' trên ô, số đầy đủ bên dưới (không bị cắt)", async () => {
    const big = summary("QUOTES");
    mockApi(
      "SALES_MANAGER",
      routes({
        "/reports/margins/summary": () => ({
          ...big,
          total: {
            ...big.total,
            revenue: 159_600_000,
            cost: 120_000_000,
            marginAmount: 39_600_000,
          },
        }),
      }),
      { extra: GRANT },
    );
    renderScreen(<MarginReport />, "SALES_MANAGER", PERIOD);
    expect(await screen.findByText("159,6 triệu")).toBeInTheDocument();
    expect(screen.getByText("159.600.000 ₫")).toBeInTheDocument();
    expect(screen.getByText("120 triệu")).toBeInTheDocument();
    expect(screen.getByText("39,6 triệu")).toBeInTheDocument();
  });

  it("đổi sang Đơn đã chốt → gọi /orders, cột Ngày chốt, dòng khuôn và ô khuôn công ty chịu", async () => {
    const api = mockApi("ACCOUNTANT", routes(), { extra: GRANT });
    renderScreen(<MarginReport />, "ACCOUNTANT", PERIOD);
    await screen.findByText("QT-20261210-0001");
    await userEvent.click(screen.getByRole("radio", { name: L.basis.ORDERS }));
    expect(
      await screen.findByRole("columnheader", { name: L.columns.convertedAt }),
    ).toBeInTheDocument();
    expect(params(api.get, "/reports/margins/orders")[0]).toMatchObject({ from: "2026-12-01" });
    // Kế toán không mở được trang đơn → số đơn là chữ
    const orders = await screen.findAllByText("SO-20261211-0001");
    expect(orders[0]?.closest("a")).toBeNull();
    const plate = screen.getByText(L.kinds.PLATE).closest("tr") as HTMLElement;
    expect(within(plate).getByText(/900\.000/)).toBeInTheDocument();
    expect(screen.getByText(L.summary.plateCost)).toBeInTheDocument();
    expect(params(api.get, "/reports/margins/summary").some((p) => p.basis === "ORDERS")).toBe(
      true,
    );
  });

  it("Xuất Excel gửi cả bộ lọc của cơ sở đang chọn (không theo trang)", async () => {
    mockApi("ACCOUNTANT", routes(), { extra: GRANT });
    renderScreen(<MarginReport />, "ACCOUNTANT", `${PERIOD}&basis=ORDERS&salesUserId=u-sale`);
    await userEvent.click(await screen.findByRole("button", { name: /Xuất Excel/ }));
    await waitFor(() => expect(files.getFile).toHaveBeenCalledTimes(1));
    const [path, fallback] = files.getFile.mock.calls[0] as unknown as [string, string];
    const [base, query] = path.split("?");
    expect(base).toBe("/reports/margins/orders/export");
    expect(fallback).toBe(L.export.fallbackName.ORDERS);
    expect(Object.fromEntries(new URLSearchParams(query))).toEqual({
      from: "2026-12-01",
      to: "2026-12-18",
      salesUserId: "u-sale",
    });
    await waitFor(() => expect(files.saveFile).toHaveBeenCalled());
  });

  it("BE từ chối xuất (422 EXPORT_TOO_LARGE) → câu của BE cạnh nút", async () => {
    files.getFile.mockRejectedValueOnce(
      apiError(422, "EXPORT_TOO_LARGE", undefined, "Quá 50.000 dòng"),
    );
    mockApi("SALES_MANAGER", routes(), { extra: GRANT });
    renderScreen(<MarginReport />, "SALES_MANAGER", PERIOD);
    await userEvent.click(await screen.findByRole("button", { name: /Xuất Excel/ }));
    expect(await screen.findByText("Quá 50.000 dòng")).toBeInTheDocument();
  });

  it("Sale (không có reporting-margins) → bị chặn, không gọi BE", async () => {
    const api = mockApi("SALES_STAFF", routes());
    renderScreen(<MarginReport />, "SALES_STAFF", PERIOD);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(params(api.get, "/reports/margins/quotes")).toHaveLength(0);
    expect(params(api.get, "/reports/margins/summary")).toHaveLength(0);
  });

  it("kỳ quá 366 ngày → cảnh báo, không gọi BE, không cho xuất", async () => {
    const api = mockApi("SALES_MANAGER", routes(), { extra: GRANT });
    renderScreen(<MarginReport />, "SALES_MANAGER", "?from=2025-01-01&to=2026-12-18");
    expect(await screen.findByText("Khoảng tối đa 366 ngày.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Xuất Excel/ })).toBeDisabled();
    expect(params(api.get, "/reports/margins/quotes")).toHaveLength(0);
  });

  it("chưa có dòng → trống 'chưa có số liệu'; có lọc mà không ra → 'không tìm thấy' + Bỏ bộ lọc", async () => {
    const empty = { "/reports/margins/quotes": () => rowsReport("QUOTES", []) };
    mockApi("SALES_MANAGER", routes(empty), { extra: GRANT });
    const first = renderScreen(<MarginReport />, "SALES_MANAGER");
    expect(await screen.findByText(L.emptyTitle)).toBeInTheDocument();
    first.unmount();
    renderScreen(<MarginReport />, "SALES_MANAGER", "?zone=BELOW_FLOOR");
    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
  });

  it("số tổng lỗi → câu lỗi + Thử lại, bảng vẫn hiện; bảng 400 → câu của BE", async () => {
    mockApi(
      "SALES_MANAGER",
      routes({
        "/reports/margins/summary": () => {
          throw apiError(500, "INTERNAL_ERROR");
        },
      }),
      { extra: GRANT },
    );
    const view = renderScreen(<MarginReport />, "SALES_MANAGER", PERIOD);
    expect(await screen.findByText("QT-20261210-0001")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: L.retry })).toBeInTheDocument();
    view.unmount();
    vi.restoreAllMocks();
    mockApi(
      "SALES_MANAGER",
      routes({
        "/reports/margins/quotes": () => {
          throw apiError(400, "VALIDATION_FAILED", undefined, "Kỳ báo cáo không hợp lệ");
        },
      }),
      { extra: GRANT },
    );
    renderScreen(<MarginReport />, "SALES_MANAGER", PERIOD);
    expect(await screen.findByText(/Kỳ báo cáo không hợp lệ/)).toBeInTheDocument();
  });

  it("bấm dòng → ngăn chi tiết: mức giá đã gửi, ai duyệt dưới giá vốn và vì sao", async () => {
    mockApi(
      "SALES_MANAGER",
      routes({ "/reports/margins/quotes": () => rowsReport("QUOTES", [quoteRow]) }),
      {
        extra: GRANT,
      },
    );
    renderScreen(<MarginReport />, "SALES_MANAGER", PERIOD);
    await userEvent.click(await screen.findByText("Nguyễn Sale", { selector: "td, td *" }));
    const panel = await screen.findByRole("dialog");
    expect(within(panel).getByText("LY-700")).toBeInTheDocument();
    expect(within(panel).getByText(/Trần Quản Lý duyệt 10\/12\/2026/)).toBeInTheDocument();
    expect(within(panel).getAllByText(/Giữ khách lớn/).length).toBeGreaterThan(0);
    expect(
      within(panel).getByText(L.drawer.outcomes.APPROVED, { exact: false }),
    ).toBeInTheDocument();
  });

  it("bấm một dòng của khối nhóm → lọc cả báo cáo theo nó, bấm lại → bỏ; nhóm chưa gán chỉ để xem", async () => {
    const api = mockApi("SALES_MANAGER", routes(), { extra: GRANT });
    renderScreen(<MarginReport />, "SALES_MANAGER", PERIOD);
    const bySales = await screen.findByRole("region", { name: L.summary.bySales });
    const row = within(bySales).getByRole("button", { name: /Nguyễn Sale/ });
    expect(row).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(row);
    await waitFor(() =>
      expect(params(api.get, "/reports/margins/quotes").at(-1)).toMatchObject({
        salesUserId: "u-sale",
      }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: /Nguyễn Sale/, pressed: true }),
    );
    // The rows without the filter are still fresh in the cache, so nothing is asked again: the row says it is off
    expect(
      await screen.findByRole("button", { name: /Nguyễn Sale/, pressed: false }),
    ).toBeInTheDocument();
    const byType = screen.getByRole("region", { name: L.summary.byType });
    expect(within(byType).getByText(L.summary.noType).closest("button")).toBeNull();
  });

  it("lọc theo Sale / loại in lấy lựa chọn từ số tổng của kỳ", async () => {
    const api = mockApi("SALES_MANAGER", routes(), { extra: GRANT });
    renderScreen(<MarginReport />, "SALES_MANAGER", PERIOD);
    await screen.findByText("QT-20261210-0001");
    await userEvent.click(screen.getByRole("combobox", { name: L.filters.type }));
    await userEvent.click(await screen.findByRole("option", { name: "Ly giấy" }));
    await waitFor(() =>
      expect(params(api.get, "/reports/margins/quotes").at(-1)).toMatchObject({
        printProductTypeId: "pt-1",
      }),
    );
  });
});
