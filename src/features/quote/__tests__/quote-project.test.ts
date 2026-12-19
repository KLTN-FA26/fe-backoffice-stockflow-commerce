/** Project-bound quotes (flow audit 2026-12-03 §2, §3.3): form rule, body, pure selectors, lenient reads, error text. */
import { describe, expect, it } from "vitest";

import { QUOTE_PROJECT_LABELS } from "@/constants/labels-quote-project";

import { apiErrorMessage, serverErrorMessage } from "@/lib/api/error-message";

import { QUOTE_ACCEPTED, QUOTE_ROW } from "../__fixtures__/quote-ds02";
import { quoteErrorMessage } from "../errors";
import { toQuoteBody, toQuoteFormValues } from "../form-body";
import { mergeCustomerProjects, projectSkuScope, quoteProjectLabel } from "../project-selectors";
import { quoteDtoSchema, quoteRowDtoSchema } from "../schemas";
import { PROJECT_ID } from "./project-picker";
import { apiError } from "@/test/api-screen";

import type { QuoteFormOutput } from "../types";

describe("quote form — dự án là của yêu cầu giá", () => {
  it("form sửa không có ô dự án; body EditQuote không gửi projectId", () => {
    const quote = quoteDtoSchema.parse({ ...QUOTE_ACCEPTED, projectId: PROJECT_ID });
    const values = toQuoteFormValues(quote);
    expect(values).not.toHaveProperty("projectId");
    const priced = {
      ...values,
      lines: values.lines.map((line) => ({ ...line, cartonPrice: "1150000" })),
    };
    expect(toQuoteBody(priced as QuoteFormOutput)).not.toHaveProperty("projectId");
  });
});

describe("project selectors", () => {
  const projects = mergeCustomerProjects([
    { projectId: "P-2", projectName: "Bao bì Tết", skus: [] },
    { projectId: "p-1", projectName: "Ly xanh", skus: ["ly-a ", null] },
    { projectId: "P-1", projectName: null, skus: ["LY-A", "LY-B"] },
    { projectId: null, projectName: "không dự án" },
  ]);

  it("ghép theo id (không phân biệt hoa thường), SKU viết hoa không trùng, xếp theo tên", () => {
    expect(projects).toEqual([
      { id: "P-2", name: "Bao bì Tết", skus: [] },
      { id: "p-1", name: "Ly xanh", skus: ["LY-A", "LY-B"] },
    ]);
  });

  it("SKU theo dự án: SKU biết của dự án + SKU trên báo giá cùng dự án; không biết SKU nào → không lọc", () => {
    expect(projectSkuScope(projects, "", undefined)).toBeNull();
    expect([...(projectSkuScope(projects, "P-1") ?? [])]).toEqual(["LY-A", "LY-B"]);
    expect(projectSkuScope(projects, "P-2")).toEqual(new Set());
    const quote = { projectId: "P-2", lines: [{ sku: "ly-c" }] };
    expect([...(projectSkuScope(projects, "p-2", quote) ?? [])]).toEqual(["LY-C"]);
  });

  it("nhãn dự án: tên, hoặc 'Báo giá cũ (không dự án)'", () => {
    expect(
      quoteProjectLabel({ projectId: "x", projectName: "Ly xanh" }, QUOTE_PROJECT_LABELS),
    ).toBe("Ly xanh");
    expect(quoteProjectLabel({ projectId: null, noProject: true }, QUOTE_PROJECT_LABELS)).toBe(
      "Báo giá cũ (không dự án)",
    );
    expect(quoteProjectLabel({ projectId: "x" }, QUOTE_PROJECT_LABELS)).toBe("Dự án đã chọn");
  });
});

describe("schemas — trường dự án / thu hồi đọc lỏng", () => {
  it("BE cũ không có trường dự án → báo giá cũ, không đang sửa", () => {
    const quote = quoteDtoSchema.parse(QUOTE_ACCEPTED);
    expect(quote).toMatchObject({
      projectId: null,
      noProject: false,
      revising: false,
      revisionCause: null,
    });
    expect(quoteRowDtoSchema.parse(QUOTE_ROW)).toMatchObject({ projectId: null });
  });

  it("revisionCause lạ → null, không làm hỏng cả báo giá", () => {
    const quote = quoteDtoSchema.parse({
      ...QUOTE_ACCEPTED,
      revising: true,
      revisionCause: "SOMETHING_NEW",
      revisionNote: "x",
    });
    expect(quote.revisionCause).toBeNull();
    expect(quote.revisionNote).toBe("x");
  });
});

describe("câu lỗi", () => {
  it("BE không kèm câu tiếng Việt → câu dự phòng theo mã", () => {
    expect(quoteErrorMessage(apiError(409, "QUOTE_PROJECT_FIXED"))).toBe(
      "Không đổi được dự án của báo giá",
    );
    expect(quoteErrorMessage(apiError(400, "QUOTE_PROJECT_REQUIRED"))).toBe(
      "Báo giá phải thuộc một dự án thiết kế",
    );
  });

  it("DESIGN_ON_LIVE_QUOTE có câu tiếng Việt ở mọi màn chuyển thiết kế", () => {
    const error = apiError(409, "DESIGN_ON_LIVE_QUOTE");
    const text = "Bản thiết kế đang nằm trong một báo giá chưa xong, chưa chuyển dự án được";
    expect(apiErrorMessage(error)).toBe(text);
    expect(serverErrorMessage(error)).toBe(text);
  });
});
