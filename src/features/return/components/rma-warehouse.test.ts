import { describe, expect, it } from "vitest";

import { rmaWarehouseOf } from "./rma-warehouse";

import type { ReturnRequest, ReturnRow } from "../types";

const row = (id: string, warehouseId?: string | null) => ({ id, warehouseId }) as ReturnRow;
const detail = (id: string, warehouseId?: string | null) => ({ id, warehouseId }) as ReturnRequest;

describe("rmaWarehouseOf — kho nhận của phiếu theo yêu cầu trả hàng (BR-SEC-002: kho đã xuất đơn)", () => {
  it("chưa chọn yêu cầu, hoặc yêu cầu chưa tải → chưa biết kho", () => {
    expect(rmaWarehouseOf("", [row("ret-1", "wh-1")], null)).toEqual({ kind: "PENDING" });
    expect(rmaWarehouseOf("ret-9", [row("ret-1", "wh-1")], null)).toEqual({ kind: "PENDING" });
  });

  it("yêu cầu nêu kho → tự điền kho đó, không cho chọn", () => {
    expect(rmaWarehouseOf("ret-1", [row("ret-1", "wh-1")], null)).toEqual({
      kind: "KNOWN",
      warehouseId: "wh-1",
    });
  });

  it("yêu cầu mở sẵn từ màn chi tiết (ngoài trang nguồn) → lấy kho của chi tiết", () => {
    expect(rmaWarehouseOf("ret-2", [row("ret-1", "wh-1")], detail("ret-2", "wh-2"))).toEqual({
      kind: "KNOWN",
      warehouseId: "wh-2",
    });
  });

  it("yêu cầu không nêu kho (BE cũ, đơn chưa rời kho) → chọn tay như trước", () => {
    expect(rmaWarehouseOf("ret-1", [row("ret-1", null)], null)).toEqual({ kind: "CHOOSE" });
    expect(rmaWarehouseOf("ret-1", [row("ret-1")], null)).toEqual({ kind: "CHOOSE" });
  });
});
