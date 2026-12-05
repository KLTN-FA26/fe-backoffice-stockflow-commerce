/**
 * File của bản thiết kế đã duyệt (docs 12 BR-10, 17 BR-23): thiếu trong kho lưu trữ (`PRINT_FILE_MISSING`, 409) hoặc
 * lệch checksum (`PRINT_FILE_MISMATCH`, 409) — hiện câu BE nêu SKU; kho tệp mất kết nối vẫn là `STORAGE_ERROR` (503).
 */
import { describe, expect, it } from "vitest";

import { PRODUCTION_ERROR_MESSAGES } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { isStaleProductionOrderError, productionOrderErrorMessage } from "../errors";

const MISSING_FROM_BE =
  "SKU LY500-ABC: kho lưu trữ tệp không còn file mô tả thiết kế của bản thiết kế đã duyệt. Không gửi sản xuất khi thiếu file đã duyệt: khách tạo bản sửa thiết kế và gửi duyệt lại (Sale hướng dẫn qua chat).";

describe("lỗi file của bản thiết kế khi lập / gửi đơn sản xuất", () => {
  it("PRINT_FILE_MISSING → câu BE nêu SKU và loại file, không phải dữ liệu cũ", () => {
    const error = new ApiError(409, "PRINT_FILE_MISSING", MISSING_FROM_BE);
    expect(productionOrderErrorMessage(error)).toBe(MISSING_FROM_BE);
    expect(isStaleProductionOrderError(error)).toBe(false);
  });

  it("PRINT_FILE_MISSING không có câu BE → câu dự phòng trong constants", () => {
    expect(productionOrderErrorMessage(new ApiError(409, "PRINT_FILE_MISSING", ""))).toBe(
      PRODUCTION_ERROR_MESSAGES.PRINT_FILE_MISSING,
    );
  });

  it("PRINT_FILE_MISMATCH → câu BE nêu SKU", () => {
    const message =
      "SKU LY500-ABC: file của bản thiết kế đã duyệt không còn khớp mã kiểm tra (checksum) đã chốt.";
    expect(productionOrderErrorMessage(new ApiError(409, "PRINT_FILE_MISMATCH", message))).toBe(
      message,
    );
  });

  it("STORAGE_ERROR (503, kho tệp mất kết nối) vẫn là câu Thử lại, không phải câu thiếu file", () => {
    expect(
      productionOrderErrorMessage(
        new ApiError(503, "STORAGE_ERROR", "Hệ thống lưu trữ tệp đang không khả dụng"),
      ),
    ).toBe(PRODUCTION_ERROR_MESSAGES.STORAGE_ERROR);
  });
});
