import { describe, expect, it } from "vitest";

import {
  costInput,
  extensionInput,
  remakeInput,
  settingInput,
  transferInput,
} from "../input-schemas";
import { plateSetDto, plateSetPageDto } from "../schemas";
import { PRODUCER_A, plateSet } from "./fixtures";

const TODAY = "2026-12-18";

describe("plateSetDto (hợp đồng BE PlateSetView)", () => {
  it("parse dòng danh sách không có history / productionOrders, chi phí vắng (nhập bù)", () => {
    const { history, productionOrders, cost, ...row } = plateSet();
    void history;
    void productionOrders;
    void cost;
    const parsed = plateSetPageDto.parse({
      items: [row],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    });
    expect(parsed.items[0]?.cost).toBeUndefined();
    expect(parsed.items[0]?.history).toBeUndefined();
  });

  it("nhận tiền dạng chuỗi số (BigDecimal) và trạng thái tiền khuôn", () => {
    const parsed = plateSetDto.parse({ ...plateSet(), cost: "3200000", feeState: "BORNE" });
    expect(parsed.cost).toBe(3_200_000);
    expect(parsed.feeState).toBe("BORNE");
  });
});

describe("form thao tác", () => {
  it("gia hạn: cần ngày hoặc số cái, ngày sau hôm nay, lý do bắt buộc", () => {
    const schema = extensionInput(TODAY);
    expect(schema.safeParse({ until: "", units: "", note: "ok" }).success).toBe(false);
    expect(schema.safeParse({ until: TODAY, units: "", note: "ok" }).success).toBe(false);
    expect(schema.safeParse({ until: "", units: "0", note: "ok" }).success).toBe(false);
    expect(schema.safeParse({ until: "", units: "5000", note: " " }).success).toBe(false);
    expect(schema.parse({ until: "2027-01-10", units: "", note: " còn tốt " })).toEqual({
      until: "2027-01-10",
      units: undefined,
      note: "còn tốt",
    });
  });

  it("làm lại: công ty chịu chỉ khi hết hạn — cần đơn / báo giá và lý do; lý do khác thì bỏ", () => {
    const base = { cost: "3200000", borneKind: "ORDER", borneForId: "", note: "" } as const;
    expect(
      remakeInput.safeParse({ ...base, cause: "REMAKE_EXPIRED", companyBorne: true }).success,
    ).toBe(false);
    expect(
      remakeInput.parse({
        ...base,
        cause: "REMAKE_EXPIRED",
        companyBorne: true,
        borneKind: "QUOTE",
        borneForId: "q-1",
        note: "Khách đặt lại",
      }),
    ).toEqual({
      cause: "REMAKE_EXPIRED",
      cost: 3_200_000,
      companyBorne: true,
      borneForQuoteId: "q-1",
      borneForOrderId: undefined,
      note: "Khách đặt lại",
    });
    const worn = remakeInput.parse({
      ...base,
      cause: "REMAKE_WORN",
      companyBorne: true,
      borneForId: "o",
    });
    expect(worn.companyBorne).toBe(false);
    expect(worn.borneForOrderId).toBeUndefined();
    expect(
      remakeInput.safeParse({ ...base, cause: "REMAKE_WORN", companyBorne: false, cost: "0" })
        .success,
    ).toBe(false);
  });

  it("chuyển nơi giữ khác nơi đang giữ; sửa chi phí phải khác chi phí cũ; báo trước 1–365", () => {
    expect(transferInput(PRODUCER_A).safeParse({ producerId: PRODUCER_A, note: "" }).success).toBe(
      false,
    );
    expect(costInput(3_200_000).safeParse({ cost: "3200000", reason: "x" }).success).toBe(false);
    expect(costInput(null).parse({ cost: "900000", reason: " x " })).toEqual({
      cost: 900_000,
      reason: "x",
    });
    expect(settingInput.safeParse({ expiryNoticeDays: "0" }).success).toBe(false);
    expect(settingInput.safeParse({ expiryNoticeDays: "366" }).success).toBe(false);
    expect(settingInput.parse({ expiryNoticeDays: "45" })).toEqual({ expiryNoticeDays: 45 });
  });
});
