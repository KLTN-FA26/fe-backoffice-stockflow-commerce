/**
 * Ngày mẫu của "Việc của bạn" (`?mockDay=`): chỉ lệnh đếm của trang, đúng hình dạng endpoint; tắt thì không chạm gì.
 */
import { afterEach, describe, expect, it } from "vitest";

import { mockWorkDayResponse } from "./mock-work-day";

const at = (search: string) => window.history.replaceState({}, "", `/admin${search}`);
afterEach(() => at(""));

describe("mockWorkDayResponse", () => {
  it("không có tham số → không làm gì (số đến từ danh sách mock)", () => {
    expect(mockWorkDayResponse("GET", "/quotes?page=0&size=1&priceReview=PENDING")).toBeNull();
  });

  it("busy: trả số của đúng hàng (khớp đường dẫn + tham số, bỏ phân trang và mốc ngày)", () => {
    at("?mockDay=busy");
    expect(
      mockWorkDayResponse(
        "GET",
        "/quotes?page=0&size=1&status=SENT&validUntilTo=2026-12-05&responsibleToMe=true",
      )?.data,
    ).toMatchObject({ totalElements: 2 });
    expect(
      mockWorkDayResponse(
        "GET",
        "/orders/delivery-failures/count?status=OPEN&overdue=true&responsibleToMe=true",
      )?.data,
    ).toEqual({ count: 1 });
    expect(
      mockWorkDayResponse("GET", "/production-progress?page=0&size=1&view=AT_RISK")?.data,
    ).toMatchObject({ orderCount: 2, rows: { totalElements: 2 } });
  });

  it("empty: mọi lệnh đếm của trang bằng 0", () => {
    at("?mockDay=empty");
    expect(
      mockWorkDayResponse("GET", "/installments?page=0&size=1&owing=true")?.data,
    ).toMatchObject({ totalElements: 0 });
  });

  it("không đụng danh sách thật, endpoint khác hay lệnh ghi", () => {
    at("?mockDay=busy");
    expect(mockWorkDayResponse("GET", "/quotes?page=0&size=20&status=SENT")).toBeNull();
    expect(mockWorkDayResponse("GET", "/goods-receipts?page=0&size=1")).toBeNull();
    expect(mockWorkDayResponse("POST", "/quotes?page=0&size=1")).toBeNull();
  });
});
