import { describe, expect, it } from "vitest";

import { UI_LABELS } from "@/constants";

import {
  capacityBoardDto,
  capacityBoardListDto,
  factorFromPercent,
  utilizationFactorInput,
} from "../schemas";
import { fullBoardJson, roomyBoardJson } from "./fixtures";

const V = UI_LABELS.warehouseCapacity.validation;
const errorOf = (factorPercent: string) => {
  const result = utilizationFactorInput.safeParse({ factorPercent, binClearanceMm: "10" });
  return result.success ? null : result.error.issues[0]?.message;
};
const clearanceErrorOf = (binClearanceMm: string) => {
  const result = utilizationFactorInput.safeParse({ factorPercent: "85", binClearanceMm });
  return result.success ? null : result.error.issues[0]?.message;
};

describe("capacityBoardDto — hợp đồng BE `WarehouseCapacityBoard`", () => {
  it("nhận BigDecimal dạng chuỗi và số; % vắng khi null (non_null)", () => {
    const board = capacityBoardDto.parse(fullBoardJson);
    expect(board.projectedFreeM3).toBe(-20);
    expect(board.occupiedPercent).toBe(95);
    const [list] = capacityBoardListDto.parse([roomyBoardJson]);
    expect(list?.groups.find((g) => g.kind === "AREA")?.capacityM3).toBeUndefined();
  });
  it("loại nhóm lạ → lỗi hợp đồng, không âm thầm hiện sai", () => {
    const broken = { ...roomyBoardJson, groups: [{ ...roomyBoardJson.groups[0], kind: "BIN" }] };
    expect(capacityBoardDto.safeParse(broken).success).toBe(false);
  });
});

describe("utilizationFactorInput — C43 (chốt lại 2026-12-04): hệ số trong [70%, 100%], khe hở 0–50 mm", () => {
  it("nhận 70, 85, 100 và 85.25", () => {
    for (const value of ["70", "85", "100", "85.25"]) expect(errorOf(value)).toBeNull();
  });
  it("dưới 70% bị chặn", () => {
    expect(errorOf("69.99")).toBe(V.factorRange);
    expect(errorOf("0,5")).toBe(V.factorRange);
  });
  it("khe hở: số nguyên 0–50 mm", () => {
    for (const value of ["0", "10", "50"]) expect(clearanceErrorOf(value)).toBeNull();
    expect(clearanceErrorOf("51")).toBe(V.clearanceRange);
    expect(clearanceErrorOf("10.5")).toBe(V.clearanceWhole);
    expect(clearanceErrorOf("-1")).toBe(V.clearanceWhole);
    expect(clearanceErrorOf(" ")).toBe(V.clearanceRequired);
  });
  it("bắt buộc nhập", () => {
    expect(errorOf("  ")).toBe(V.factorRequired);
  });
  it("0% và trên 100% bị chặn", () => {
    expect(errorOf("0")).toBe(V.factorRange);
    expect(errorOf("100.01")).toBe(V.factorRange);
  });
  it("tối đa 2 chữ số thập phân, không nhận chữ / số âm", () => {
    expect(errorOf("85.125")).toBe(V.factorDecimals);
    expect(errorOf("-5")).toBe(V.factorDecimals);
    expect(errorOf("abc")).toBe(V.factorDecimals);
  });
});

describe("factorFromPercent", () => {
  it("phần trăm → hệ số BE (0, 1], 4 số lẻ", () => {
    expect(factorFromPercent("85")).toBe(0.85);
    expect(factorFromPercent("85,25")).toBe(0.8525);
    expect(factorFromPercent("100")).toBe(1);
  });
});
