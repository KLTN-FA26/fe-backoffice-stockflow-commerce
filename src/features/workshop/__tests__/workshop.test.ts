import { describe, expect, it } from "vitest";

import { SHARED_QUERY_ROOTS, WORKSHOP_LABELS, WORKSHOP_LIMITS } from "@/constants";
import { workshopWithWarehouse } from "@/lib/references/workshop-options";

import { createBodyOf, updateInputOf, workshopFormValuesOf } from "../api";
import { statusChangeOf, workshopActions } from "../lifecycle";
import { workshopKeys } from "../queries";
import { workshopDto, workshopFormSchema } from "../schemas";
import { figuresLookup, methodNamesOf, warehousesOf, workshopPage } from "../selectors";

import type { WorkshopPageParams } from "../selectors";

const row = (over: Record<string, unknown> = {}) =>
  workshopDto.parse({
    id: "w-1",
    warehouseId: "wh-1",
    warehouseCode: "HAN",
    warehouseName: "Kho Hà Nội",
    code: "HAN-X1",
    name: "Xưởng 1",
    standardLeadDays: 14,
    status: "ACTIVE",
    version: 2,
    ...over,
  });
const blank = { ...workshopFormValuesOf(), warehouseId: "wh-1", code: "HAN-X1", name: "Xưởng 1" };

describe("DTO và form xưởng", () => {
  it("BE bỏ trường null: không có người phụ trách, cách in, usage vẫn đọc được", () => {
    expect(row()).toMatchObject({ printMethods: [] });
    expect(methodNamesOf(row())).toBe(WORKSHOP_LABELS.noMethods);
  });

  it("form trống: 14 ngày; thiếu kho, mã, tên thì không hợp lệ khi thêm, sửa chỉ cần tên", () => {
    const empty = workshopFormValuesOf();
    expect(empty.standardLeadDays).toBe(String(WORKSHOP_LIMITS.leadDaysDefault));
    expect(workshopFormSchema(false).safeParse(empty).success).toBe(false);
    expect(workshopFormSchema(true).safeParse({ ...empty, name: "X" }).success).toBe(true);
  });

  it.each([
    ["A", false],
    ["-HAN", false],
    ["han_x-1", true],
    ["A".repeat(33), false],
  ])("mã %s", (code, valid) => {
    expect(workshopFormSchema(false).safeParse({ ...blank, code }).success).toBe(valid);
  });

  it.each([
    ["0", false],
    ["366", false],
    ["1.5", false],
    ["", true],
    ["365", true],
  ])("ngày làm chuẩn %s", (standardLeadDays, valid) => {
    expect(workshopFormSchema(false).safeParse({ ...blank, standardLeadDays }).success).toBe(valid);
  });

  it("body tạo có kho và mã viết hoa; body sửa thì không", () => {
    expect(createBodyOf({ ...blank, code: "han-x1", standardLeadDays: "" })).toMatchObject({
      warehouseId: "wh-1",
      code: "HAN-X1",
      standardLeadDays: 14,
      printMethods: [],
    });
    const { id, body } = updateInputOf(blank, { id: "w-1", version: 7 });
    expect(id).toBe("w-1");
    expect(body.version).toBe(7);
    expect(body).not.toHaveProperty("warehouseId");
  });
});

const EVERYWHERE = { scope: "all", warehouses: [] } as const;

describe("số thùng đang làm của xưởng", () => {
  const progress = [
    {
      workshopId: "w-1",
      openProductionOrders: 3,
      cartons: 500,
      awaitingReceiptCartons: 230,
      receivedCartons: 70,
      remainingCartons: 200,
    },
  ];
  const NOTHING = { openOrders: 0, cartons: 0, awaiting: 0, done: 0, remaining: 0 };
  const other = row({ id: "w-9", warehouseId: "wh-2", status: "INACTIVE" });

  it("Đã xong = chờ kho đếm + đã nhập", () => {
    expect(figuresLookup(progress, EVERYWHERE)(row())).toEqual({
      openOrders: 3,
      cartons: 500,
      awaiting: 230,
      done: 300,
      remaining: 200,
    });
  });

  it("vắng mặt trong kết quả = 0; chưa có kết quả thì không biết, không phải 0", () => {
    expect(figuresLookup(progress, EVERYWHERE)(other)).toEqual(NOTHING);
    expect(figuresLookup(undefined, EVERYWHERE)(row())).toBeNull();
  });

  it("người theo kho: xưởng kho mình vắng mặt = 0, xưởng kho khác = không biết", () => {
    const warehouses = [{ id: "wh-1", prefix: "HAN" }];
    const figuresOf = figuresLookup(progress, { scope: "restricted", warehouses });
    expect(figuresOf(row({ id: "w-2" }))).toEqual(NOTHING);
    expect(figuresOf(other)).toBeNull();
    expect(figuresLookup([], { scope: "unknown", warehouses: [] })(row())).toBeNull();
  });

  it("khoá nằm dưới root đơn sản xuất: mutation của đơn sản xuất và phiếu nhập làm mới luôn", () => {
    expect(workshopKeys.progress[0]).toBe(SHARED_QUERY_ROOTS.productionOrders);
  });
});

describe("danh sách xưởng", () => {
  const rows = [
    row(),
    row({ id: "w-2", code: "HAN-X2", name: "Xưởng 2", status: "INACTIVE" }),
    row({
      id: "w-3",
      code: "HCM-X1",
      name: "Xưởng Đức",
      warehouseId: "wh-2",
      warehouseCode: "HCM",
    }),
  ];
  const all = {
    q: "",
    warehouseId: null,
    status: null,
    remainingSort: null,
    page: 0,
    size: 2,
  } as const;
  const unknown = () => null;
  const pageOf = (params: Partial<WorkshopPageParams>, figuresOf = figuresLookup([], EVERYWHERE)) =>
    workshopPage(rows, { ...all, ...params }, figuresOf);

  it("chia trang, lọc kho + trạng thái, tìm không dấu", () => {
    expect(workshopPage(rows, all, unknown)).toMatchObject({
      totalElements: 3,
      totalPages: 2,
      hasNext: true,
      hasPrevious: false,
    });
    expect(pageOf({ page: 1 }).items.map((r) => r.id)).toEqual(["w-3"]);
    expect(pageOf({ warehouseId: "wh-1", status: "INACTIVE" }).items).toHaveLength(1);
    expect(pageOf({ q: "duc" }).items.map((r) => r.id)).toEqual(["w-3"]);
    expect(warehousesOf(rows).map((w) => w.value)).toEqual(["wh-1", "wh-2"]);
  });

  it("sắp xếp theo Còn phải làm trước khi cắt trang; xưởng không biết số luôn đứng cuối", () => {
    const remaining = new Map([
      ["w-2", 5],
      ["w-3", 9],
    ]);
    const figuresOf = ({ id }: { id: string }) => {
      const left = remaining.get(id);
      return left === undefined
        ? null
        : { openOrders: 1, cartons: left, awaiting: 0, done: 0, remaining: left };
    };
    const ids = (remainingSort: "asc" | "desc", page = 0) =>
      pageOf({ remainingSort, page }, figuresOf).items.map((r) => r.id);
    expect(ids("asc")).toEqual(["w-2", "w-3"]);
    expect(ids("desc")).toEqual(["w-3", "w-2"]);
    expect(ids("desc", 1)).toEqual(["w-1"]);
    // Không biết số nào: giữ thứ tự BE
    expect(pageOf({ remainingSort: "desc", size: 3 }, unknown).items.map((r) => r.id)).toEqual([
      "w-1",
      "w-2",
      "w-3",
    ]);
  });

  it("tên xưởng ở nơi có nhiều kho kèm mã kho", () => {
    expect(workshopWithWarehouse(row())).toBe("Xưởng 1 · HAN");
    expect(workshopWithWarehouse({ name: "Xưởng 1", warehouseCode: null })).toBe("Xưởng 1");
  });
});

describe("quyền trên xưởng", () => {
  it("theo mã quyền workshops:*", () => {
    const can = (codes: string[]) => (code: string) => codes.includes(code);
    expect(workshopActions(can(["workshops:READ"]))).toEqual({
      read: true,
      create: false,
      edit: false,
    });
    expect(workshopActions(can(["workshops:CREATE", "workshops:UPDATE"]))).toEqual({
      read: false,
      create: true,
      edit: true,
    });
    expect(statusChangeOf({ status: "ACTIVE" })).toBe("deactivate");
    expect(statusChangeOf({ status: "INACTIVE" })).toBe("activate");
  });
});
