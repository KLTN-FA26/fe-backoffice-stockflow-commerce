import { describe, expect, it } from "vitest";

import { collectionsFixture, followUpsFixture } from "./__fixtures__/contract";
import { collectionsDto } from "./schemas-money";
import { followUpsDto } from "./schemas-operations";
import {
  filterCollections,
  filterFollowUps,
  hasCollectionFilters,
  hasFollowUpFilters,
} from "./selectors-lists";

import type { CollectionFilters, FollowUpFilters } from "./selectors-lists";

const collections = collectionsDto.parse(collectionsFixture).items;
const followUps = followUpsDto.parse(followUpsFixture).items;

const NO_COLLECTION_FILTER: CollectionFilters = {
  q: "",
  contract: "",
  order: "",
  customer: "",
  salesperson: "",
  priority: [],
};
const NO_FOLLOW_UP_FILTER: FollowUpFilters = {
  q: "",
  code: "",
  producer: "",
  affects: "",
  reason: [],
};

function first<T>(items: readonly T[]): T {
  const [item] = items;
  if (item === undefined) throw new Error("fixture rỗng");
  return item;
}

const contracts = (items: typeof collections) => items.map((item) => item.contractNumber);

describe("filterCollections — lọc phía FE trên dòng đã tải (contract §2.2 không có tham số lọc)", () => {
  it("không lọc gì → giữ nguyên mọi dòng và thứ tự", () => {
    expect(filterCollections(collections, NO_COLLECTION_FILTER)).toEqual(collections);
    expect(hasCollectionFilters(NO_COLLECTION_FILTER)).toBe(false);
  });

  it("tìm chính quét hợp đồng, đơn, khách, người phụ trách, đợt — bỏ dấu, không phân biệt hoa thường", () => {
    const by = (q: string) =>
      contracts(filterCollections(collections, { ...NO_COLLECTION_FILTER, q }));
    expect(by("minh phat")).toEqual(["HD-20261117-000123-1"]);
    expect(by("so-20261101")).toEqual(["HD-20261101-000045-1"]);
    expect(by("nguyễn văn")).toEqual(["HD-20261117-000123-1"]);
    expect(by("đợt 1")).toEqual(["HD-20261101-000045-1"]);
    expect(by("không có")).toEqual([]);
  });

  it("lọc từng cột: khách / người phụ trách vắng (null) không khớp chữ nào", () => {
    const filtered = filterCollections(collections, {
      ...NO_COLLECTION_FILTER,
      customer: "công ty",
    });
    expect(contracts(filtered)).toEqual(["HD-20261117-000123-1"]);
    expect(
      contracts(filterCollections(collections, { ...NO_COLLECTION_FILTER, salesperson: "a" })),
    ).toEqual(["HD-20261117-000123-1"]);
    expect(
      contracts(filterCollections(collections, { ...NO_COLLECTION_FILTER, contract: "000045" })),
    ).toEqual(["HD-20261101-000045-1"]);
    expect(
      contracts(filterCollections(collections, { ...NO_COLLECTION_FILTER, order: "0123" })),
    ).toEqual(["HD-20261117-000123-1"]);
  });

  it("ưu tiên chọn nhiều; giá trị lạ (null) không khớp lựa chọn nào", () => {
    const priority = (values: string[]) =>
      contracts(filterCollections(collections, { ...NO_COLLECTION_FILTER, priority: values }));
    expect(priority(["HIGH"])).toEqual(["HD-20261101-000045-1"]);
    expect(priority(["HIGH", "MEDIUM"])).toHaveLength(2);
    const unknown = { ...first(collections), priority: null };
    expect(filterCollections([unknown], { ...NO_COLLECTION_FILTER, priority: ["HIGH"] })).toEqual(
      [],
    );
    expect(hasCollectionFilters({ ...NO_COLLECTION_FILTER, priority: ["LOW"] })).toBe(true);
  });

  it("chữ chỉ có khoảng trắng không phải bộ lọc", () => {
    expect(hasCollectionFilters({ ...NO_COLLECTION_FILTER, q: "   " })).toBe(false);
    expect(filterCollections(collections, { ...NO_COLLECTION_FILTER, q: "   " })).toHaveLength(2);
  });
});

describe("filterFollowUps — lọc phía FE (contract §3.3)", () => {
  const second = {
    ...first(followUps),
    productionOrderId: "po-2",
    code: "PO-PRD-20261120-0009",
    producer: "Xưởng In Hoà Bình",
    reason: "DUE_SOON" as const,
    affects: [],
  };
  const items = [...followUps, second];
  const codes = (filters: Partial<FollowUpFilters>) =>
    filterFollowUps(items, { ...NO_FOLLOW_UP_FILTER, ...filters }).map((item) => item.code);

  it("không lọc gì → giữ nguyên", () => {
    expect(codes({})).toHaveLength(2);
    expect(hasFollowUpFilters(NO_FOLLOW_UP_FILTER)).toBe(false);
  });

  it("tìm chính quét mã lệnh, nhà sản xuất, đơn và khách bị ảnh hưởng", () => {
    expect(codes({ q: "hoa binh" })).toEqual(["PO-PRD-20261120-0009"]);
    expect(codes({ q: "SO-20261117" })).toEqual(["PO-PRD-20261115-0003"]);
    expect(codes({ q: "minh phát" })).toEqual(["PO-PRD-20261115-0003"]);
  });

  it("lọc cột: nhà sản xuất null không khớp; đơn bị ảnh hưởng rỗng không khớp", () => {
    expect(codes({ producer: "xưởng" })).toEqual(["PO-PRD-20261120-0009"]);
    expect(codes({ affects: "0123" })).toEqual(["PO-PRD-20261115-0003"]);
    expect(codes({ code: "0009" })).toEqual(["PO-PRD-20261120-0009"]);
  });

  it("lý do chọn nhiều", () => {
    expect(codes({ reason: ["LATE"] })).toEqual(["PO-PRD-20261115-0003"]);
    expect(codes({ reason: ["LATE", "DUE_SOON"] })).toHaveLength(2);
    expect(codes({ reason: ["AT_RISK"] })).toEqual([]);
    expect(hasFollowUpFilters({ ...NO_FOLLOW_UP_FILTER, reason: ["AT_RISK"] })).toBe(true);
  });
});
