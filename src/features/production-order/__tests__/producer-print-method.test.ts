/**
 * 409 `PRODUCER_PRINT_METHOD_NOT_DECLARED` (FE-02 §B11, FE-01 §3.2 bước 11): đơn vị đã khai cách in mà không in được
 * dòng nào khi lập / sửa / gửi đơn sản xuất. Liệt kê từ `details.lines` — mỗi dòng với cách in của chính nó.
 */
import { describe, expect, it } from "vitest";

import { PRODUCTION_ERROR_MESSAGES } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { productionOrderErrorMessage } from "../errors";

const refusal = (details: Record<string, unknown> | undefined) =>
  new ApiError(
    409,
    "PRODUCER_PRINT_METHOD_NOT_DECLARED",
    "English",
    undefined,
    undefined,
    undefined,
    undefined,
    details,
  );

describe("productionOrderErrorMessage — đơn vị không in được cách in của dòng", () => {
  it("liệt kê từ details.lines, không lấy printMethod của dòng đầu cho mọi dòng", () => {
    const message = productionOrderErrorMessage(
      refusal({
        sku: "LY-12OZ-XANH",
        printMethod: "SCREEN",
        producer: "Nhà in Minh Phát",
        skus: ["LY-12OZ-XANH", "TUI-KRAFT-01"],
        lines: [
          { sku: "LY-12OZ-XANH", printMethod: "SCREEN" },
          { sku: "TUI-KRAFT-01", printMethod: "FLEXO" },
        ],
      }),
    );
    expect(message).toContain(
      "Nhà in Minh Phát chưa khai cách in của: LY-12OZ-XANH (SCREEN), TUI-KRAFT-01 (FLEXO)",
    );
    expect(message).not.toContain("English");
  });

  it("không có tên đơn vị → 'Xưởng in'", () => {
    expect(
      productionOrderErrorMessage(refusal({ lines: [{ sku: "LY-1", printMethod: "OFFSET" }] })),
    ).toMatch(/^Xưởng in chưa khai cách in của: LY-1 \(OFFSET\)/);
  });

  it("details sai dạng / vắng → câu chung trong constants, không hiện câu tiếng Anh", () => {
    expect(productionOrderErrorMessage(refusal(undefined))).toBe(
      PRODUCTION_ERROR_MESSAGES.PRODUCER_PRINT_METHOD_NOT_DECLARED,
    );
    expect(productionOrderErrorMessage(refusal({ lines: [] }))).toBe(
      PRODUCTION_ERROR_MESSAGES.PRODUCER_PRINT_METHOD_NOT_DECLARED,
    );
  });
});
