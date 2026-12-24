import { describe, expect, it } from "vitest";

import { markedAnswerPageFixture, usageFixture } from "./__fixtures__/contract";
import { markedAnswerDto, usageDto } from "./schemas-admin";
import {
  dailyUses,
  defaultUsageRange,
  featureLabel,
  filterUsageRows,
  goldenCaseText,
  toolOutcomeTone,
  totalUses,
  usageRoleLabel,
  usageRoles,
} from "./selectors-admin";

const usage = usageDto.parse(usageFixture);

describe("selectors-admin (contract §5)", () => {
  it("vai trò nối bằng + → tên tiếng Việt; OTHER và mã lạ đọc được", () => {
    expect(usageRoleLabel("SALES_STAFF+SALES_MANAGER")).toBe(
      "Nhân viên kinh doanh + Quản lý kinh doanh",
    );
    expect(usageRoleLabel("OTHER")).toBe("Vai trò khác");
    expect(usageRoleLabel("SHIFT_LEAD")).toBe("Shift lead");
  });

  it("tính năng lạ → giữ khoá", () => {
    expect(featureLabel("chat")).toBe("Hỏi trợ lý");
    expect(featureLabel("new-thing")).toBe("new-thing");
  });

  it("tông kết quả công cụ, giá trị lạ trung tính", () => {
    expect(toolOutcomeTone("OK")).toBe("positive");
    expect(toolOutcomeTone("NOT_FOUND")).toBe("warning");
    expect(toolOutcomeTone("DENIED")).toBe("danger");
    expect(toolOutcomeTone(null)).toBe("neutral");
  });

  it("ca kiểm thử là JSON thụt 2", () => {
    const answer = markedAnswerDto.parse(markedAnswerPageFixture.items[0]);
    expect(JSON.parse(goldenCaseText(answer))).toEqual(answer.goldenCase);
    expect(goldenCaseText(answer)).toContain('\n  "useCase"');
  });

  it("lọc FE: rỗng = không lọc; theo tính năng và vai trò", () => {
    expect(filterUsageRows(usage.rows, [], [])).toHaveLength(2);
    expect(filterUsageRows(usage.rows, ["chat"], [])).toHaveLength(1);
    expect(filterUsageRows(usage.rows, [], ["ACCOUNTANT"])).toHaveLength(0);
    expect(usageRoles(usage.rows)).toEqual(["SALES_STAFF", "SALES_STAFF+SALES_MANAGER"]);
  });

  it("gộp theo ngày, ngày không có lượt = 0, đủ cả khoảng", () => {
    const days = dailyUses(usage.rows, { from: "2026-11-30", to: "2026-12-02" });
    expect(days).toEqual([
      { day: "2026-11-30", uses: 0 },
      { day: "2026-12-01", uses: 15 },
      { day: "2026-12-02", uses: 0 },
    ]);
    expect(totalUses(usage.rows)).toBe(15);
  });

  it("mặc định 30 ngày tính tới hôm nay", () => {
    expect(defaultUsageRange("2026-12-02")).toEqual({ from: "2026-11-03", to: "2026-12-02" });
  });
});
