/**
 * Lãi lỗ vận chuyển (QUYET-DINH VC-15; HOP-DONG-API §1.12, §1.13, §3.5 R1): kỳ mặc định 30 ngày giờ Việt Nam, tối đa 366
 * ngày (không gọi BE khi sai), bộ lọc trên URL với tên tham số BE, tổng của kỳ và dòng theo đơn.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FREIGHT_REPORT_LABELS as L } from "@/constants/labels-freight";
import { FREIGHT_REPORT_PERMISSIONS } from "@/constants/permissions";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { FreightPnlReport } from "..";
import { freightPnlFilterInputSchema, freightPnlResponseSchema } from "../schemas";
import { freightPnlQuery, marginTone, resolveFreightPeriod } from "../selectors";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin/reports/freight-pnl",
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const PNL = "/reports/freight-pnl";
const READ = [FREIGHT_REPORT_PERMISSIONS.viewPage, FREIGHT_REPORT_PERMISSIONS.read];

/** §1.13: chỉ chuyến đợt 1 rời kho trong kỳ — cước 1 900 000, phí phân bổ 1 706 773, lỗ 193 227. */
const row = {
  orderId: "o-1",
  orderNumber: "SO-2026-0001",
  customerId: "cus-1",
  customerName: "Công ty An Phát",
  fee: 3_200_200,
  feeAllocated: 1_706_773,
  cost: 1_900_000,
  margin: -193_227,
  marginPercent: -11.32,
  loads: 1,
  cartons: 210,
  unpricedLoads: 0,
  priceUnavailableLoads: 0,
  weightBasis: "BUDGET",
  shareBasis: "VOLUME",
};
const report = (rows: unknown[], unpricedLoads = 0, priceUnavailableLoads = 0) => ({
  from: "2026-12-01",
  to: "2026-12-15",
  totals: {
    orders: rows.length,
    loads: 1,
    unpricedLoads,
    priceUnavailableLoads,
    feeAllocated: 1_706_773,
    cost: 1_900_000,
    margin: -193_227,
    marginPercent: -11.32,
  },
  rows: bePage(rows),
});
const calls = (get: ReturnType<typeof mockApi>["get"]) =>
  get.mock.calls
    .filter(([url]) => url === PNL)
    .map(([, config]) => Object.fromEntries((config as { params: URLSearchParams }).params));

describe("kỳ và tham số (thuần)", () => {
  it("thiếu ngày → 30 ngày gần nhất giờ Việt Nam; ngược / quá 366 ngày / sai ngày → lỗi, không đổi ngầm", () => {
    expect(resolveFreightPeriod(null, null, null, "2026-12-15").filter).toEqual({
      from: "2026-11-16",
      to: "2026-12-15",
    });
    expect(resolveFreightPeriod("2026-12-15", "2026-12-01", null).error).toBe("reversed");
    expect(resolveFreightPeriod("2025-01-01", "2026-12-15", null).error).toBe("tooLong");
    expect(resolveFreightPeriod("2026-02-31", "2026-03-01", null).error).toBe("invalid");
  });

  it("366 ngày vẫn được (biên của BE); bộ lọc `.strict()`", () => {
    expect(
      freightPnlFilterInputSchema.safeParse({ from: "2026-01-01", to: "2027-01-01" }).success,
    ).toBe(true);
    expect(
      freightPnlFilterInputSchema.safeParse({ from: "2026-01-01", to: "2026-01-02", sort: "x" })
        .success,
    ).toBe(false);
  });

  it("tham số gửi BE: from, to, customerId (khi có), page, size", () => {
    expect(
      Object.fromEntries(
        freightPnlQuery(
          { from: "2026-12-01", to: "2026-12-15", customerId: "c" },
          { page: 0, size: 15 },
        ),
      ),
    ).toEqual({ from: "2026-12-01", to: "2026-12-15", customerId: "c", page: "0", size: "15" });
  });

  it("tông chênh lệch: lỗ → danger, lãi → positive, hoà → neutral", () => {
    expect(marginTone(-1)).toBe("danger");
    expect(marginTone(1)).toBe("positive");
    expect(marginTone(0)).toBe("neutral");
  });

  it("phản hồi: dòng trải phẳng như trang, cách chia lạ → UNKNOWN (mock contract)", () => {
    const parsed = freightPnlResponseSchema.parse(report([{ ...row, shareBasis: "COUNT" }]));
    expect(parsed.items[0]?.shareBasis).toBe("UNKNOWN");
    expect(parsed.totals.margin).toBe(-193_227);
    expect(parsed.from).toBe("2026-12-01");
  });
});

describe("màn báo cáo", () => {
  it("đọc kỳ + khách từ URL, gửi đúng tham số BE; hiện tổng và dòng lỗ", async () => {
    const { get } = mockApi("ACCOUNTANT", { get: { [PNL]: () => report([row]) } }, { extra: READ });
    renderScreen(
      <FreightPnlReport />,
      "ACCOUNTANT",
      "?from=2026-12-01&to=2026-12-15&customerId=cus-1",
    );
    expect(await screen.findByText("SO-2026-0001")).toBeInTheDocument();
    expect(calls(get)[0]).toEqual({
      from: "2026-12-01",
      to: "2026-12-15",
      customerId: "cus-1",
      page: "0",
      size: "15",
    });
    expect(screen.getAllByText("-193.227 ₫").length).toBeGreaterThan(0);
    expect(screen.getAllByText("-11,32%").length).toBeGreaterThan(0);
    expect(screen.getByText(L.weightBasis.BUDGET)).toBeInTheDocument();
  });

  it("có chuyến đặt trước khi ghi giá → nhắc rõ cước không tính", async () => {
    mockApi("ACCOUNTANT", { get: { [PNL]: () => report([row], 2) } }, { extra: READ });
    renderScreen(<FreightPnlReport />, "ACCOUNTANT", "?from=2026-12-01&to=2026-12-15");
    expect(await screen.findByText(L.unpricedNote(2))).toBeInTheDocument();
  });

  it("review fix 2026-12-01: chuyến không lấy được giá đếm riêng ở tổng và ở dòng", async () => {
    mockApi(
      "ACCOUNTANT",
      {
        get: {
          [PNL]: () => report([{ ...row, unpricedLoads: 1, priceUnavailableLoads: 1 }], 1, 1),
        },
      },
      { extra: READ },
    );
    renderScreen(<FreightPnlReport />, "ACCOUNTANT", "?from=2026-12-01&to=2026-12-15");
    expect(await screen.findByText(L.totals.priceUnavailableLoads)).toBeInTheDocument();
    expect(screen.getByText(L.priceUnavailableRow(1))).toBeInTheDocument();
    expect(screen.getByText(L.unpricedRow(1))).toBeInTheDocument();
  });

  it("kỳ quá 366 ngày → cảnh báo, KHÔNG gọi BE", async () => {
    const { get } = mockApi("ACCOUNTANT", { get: { [PNL]: () => report([]) } }, { extra: READ });
    renderScreen(<FreightPnlReport />, "ACCOUNTANT", "?from=2025-01-01&to=2026-12-15");
    expect(await screen.findByText(L.range.tooLong)).toBeInTheDocument();
    await waitFor(() => expect(calls(get)).toEqual([]));
  });

  it("chỉ VIEW_PAGE (thiếu READ) → bị chặn ở cổng trang", async () => {
    const { get } = mockApi(
      "ACCOUNTANT",
      { get: { [PNL]: () => report([]) } },
      { extra: [FREIGHT_REPORT_PERMISSIONS.viewPage] },
    );
    renderScreen(<FreightPnlReport />, "ACCOUNTANT");
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("heading")).toBeInTheDocument();
    expect(calls(get)).toEqual([]);
  });
});
