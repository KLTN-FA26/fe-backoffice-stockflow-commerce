import { describe, expect, it } from "vitest";

import { marginRowsReportSchema, marginSummarySchema } from "../schemas";
import {
  marginQuery,
  percentText,
  resolvePeriod,
  rowTarget,
  salesOptions,
  signedClass,
  typeOptions,
  worstZone,
} from "../selectors";

import { orderRow, plateRow, quoteRow, rowsReport, summary } from "./fixtures";

/** Dòng mẫu sau khi qua schema (đúng kiểu FE dùng). */
function parsed(basis: "QUOTES" | "ORDERS", raw: unknown) {
  const [row] = marginRowsReportSchema.parse(rowsReport(basis, [raw])).items;
  if (!row) throw new Error("fixture không parse ra dòng");
  return row;
}

describe("Báo cáo biên — kỳ và tham số (thuần)", () => {
  it("thiếu ngày → 30 ngày gần nhất giờ Việt Nam (mặc định BE); quá 366 ngày / đảo ngược → lỗi, không đổi ngầm", () => {
    expect(resolvePeriod(null, null, "2026-12-18")).toEqual({
      range: { from: "2026-11-19", to: "2026-12-18" },
      error: null,
    });
    expect(resolvePeriod("2025-01-01", "2026-12-18").error).toBe("tooLong");
    expect(resolvePeriod("2026-12-10", "2026-12-01").error).toBe("reversed");
  });

  it("chỉ gửi lọc đang bật; basis chỉ cho số tổng; page / size chỉ cho bảng", () => {
    const filter = {
      basis: "ORDERS" as const,
      from: "2026-12-01",
      to: "2026-12-18",
      customerId: "cus-1",
      zone: "BELOW_FLOOR" as const,
      belowCostOnly: true,
    };
    expect(Object.fromEntries(marginQuery(filter))).toEqual({
      from: "2026-12-01",
      to: "2026-12-18",
      customerId: "cus-1",
      zone: "BELOW_FLOOR",
      belowCostOnly: "true",
    });
    expect(marginQuery(filter, { withBasis: true }).get("basis")).toBe("ORDERS");
    expect(marginQuery({ ...filter, belowCostOnly: false }).has("belowCostOnly")).toBe(false);
    const paged = marginQuery(filter, { page: -1, size: 20 });
    expect([paged.get("page"), paged.get("size")]).toEqual(["0", "20"]);
  });
});

describe("Báo cáo biên — vùng, số âm, chứng từ", () => {
  it("vùng thấp nhất của dòng bỏ qua dòng thu lại; không có dòng hàng → null", () => {
    const row = parsed("QUOTES", quoteRow);
    expect(worstZone(row)).toBe("BELOW_COST");
    const [a, b] = row.lines;
    if (!a || !b) throw new Error("fixture thiếu dòng");
    expect(worstZone({ lines: [{ ...b, reversal: true }, a] })).toBe("AT_OR_ABOVE_SUGGESTED");
    expect(worstZone({ lines: [] })).toBeNull();
  });

  it("phần trăm âm hiện dấu trừ và màu danger; vắng → —", () => {
    expect(percentText(-3.25)).toBe("-3,25%");
    expect(percentText(12.5)).toBe("12,5%");
    expect(percentText(undefined)).toBe("—");
    expect(signedClass(-1)).toBe("text-danger");
    expect(signedClass(0)).toBeUndefined();
  });

  it("theo báo giá → báo giá; theo đơn → đơn; không có gì → null", () => {
    const order = parsed("ORDERS", orderRow);
    const quote = parsed("ORDERS", quoteRow);
    expect(rowTarget(order, "ORDERS")).toEqual({
      href: "/admin/orders/o-1",
      code: "SO-20261211-0001",
    });
    expect(rowTarget(quote, "ORDERS")?.href).toBe("/admin/quotes/q-1");
    expect(rowTarget(order, "QUOTES")?.code).toBe("QT-20261210-0001");
    expect(rowTarget({ ...quote, quoteId: undefined }, "QUOTES")).toBeNull();
  });

  it("lựa chọn Sale / loại in từ số tổng; bỏ nhóm chưa gán; giá trị đang lọc luôn có", () => {
    const s = marginSummarySchema.parse(summary("QUOTES"));
    expect(salesOptions(s, null)).toEqual([{ value: "u-sale", label: "Nguyễn Sale" }]);
    expect(typeOptions(s, null)).toEqual([{ value: "pt-1", label: "Ly giấy" }]);
    // No id on screen (a UUID fragment): a value the period does not list shows a neutral dash
    expect(typeOptions(s, "pt-9-abcdefgh").at(-1)).toEqual({ value: "pt-9-abcdefgh", label: "—" });
    const unnamed = marginSummarySchema.parse({
      ...summary("QUOTES"),
      bySales: [{ ...summary("QUOTES").bySales[0], salesName: undefined }],
    });
    expect(salesOptions(unnamed, null)).toEqual([{ value: "u-sale", label: "—" }]);
    expect(salesOptions(undefined, null)).toEqual([]);
  });
});

describe("Báo cáo biên — schema khớp MarginReportResponses của BE", () => {
  it("dòng báo giá, dòng khuôn (không dòng hàng, không %) và trường null bị bỏ → đọc được", () => {
    const page = marginRowsReportSchema.parse(rowsReport("ORDERS", [orderRow, plateRow]));
    expect(page.basis).toBe("ORDERS");
    expect(page.items[1]?.plateCostBorneByCompany).toBe(900000);
    expect(page.items[1]?.totals.marginOnCostPercent).toBeUndefined();
    expect(page.totalElements).toBe(2);
  });

  it("thiếu trường bắt buộc (kind, totals, lines, belowCost) hoặc vùng / loại lạ → lỗi hợp đồng, không hiện 0", () => {
    for (const key of ["kind", "totals", "lines", "belowCost", "rowAt"]) {
      const broken = Object.fromEntries(Object.entries(quoteRow).filter(([k]) => k !== key));
      expect(marginRowsReportSchema.safeParse(rowsReport("QUOTES", [broken])).success, key).toBe(
        false,
      );
    }
    const badZone = { ...quoteRow, lines: [{ ...quoteRow.lines[0], zone: "CHEAP" }] };
    expect(marginRowsReportSchema.safeParse(rowsReport("QUOTES", [badZone])).success).toBe(false);
    expect(
      marginRowsReportSchema.safeParse(rowsReport("QUOTES", [{ ...quoteRow, kind: "X" }])).success,
    ).toBe(false);
  });

  it("số tổng: nhóm không có id (chưa gán) đọc được; theo báo giá không có chi phí khuôn", () => {
    expect(marginSummarySchema.parse(summary("QUOTES")).plateCostBorneByCompany).toBeUndefined();
    expect(marginSummarySchema.parse(summary("ORDERS")).plateCostBorneByCompany).toBe(900000);
    const noTotal = Object.fromEntries(
      Object.entries(summary("QUOTES")).filter(([k]) => k !== "total"),
    );
    expect(marginSummarySchema.safeParse(noTotal).success).toBe(false);
  });
});
