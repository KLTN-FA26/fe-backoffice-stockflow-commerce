/**
 * Ma trận cách in × loại sản phẩm in × kiểu vùng in (FE-02 §B1 `cells`; BE `PrintCellValues.geometryProblem`) và xem
 * trước tác động trước khi lưu (`/impact`).
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { PrintMethodEditor } from "..";
import {
  cellErrorKeys,
  cellIssues,
  cellKey,
  cellSummary,
  EMPTY_CELL,
  matrixChanged,
  matrixRows,
  toCellRequests,
} from "../matrix";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const CUP = {
  id: "t-cup",
  code: "CUP_PAPER_WHITE",
  name: "Ly giấy trắng",
  shape: "CUP",
  sortOrder: 1,
  status: "ACTIVE",
  version: 0,
};
const BAG = {
  id: "t-bag",
  code: "BAG_KRAFT_BROWN",
  name: "Túi kraft nâu",
  shape: "BAG",
  sortOrder: 2,
  status: "ACTIVE",
  version: 0,
};
const BOX = {
  id: "t-box",
  code: "BOX_KRAFT_WHITE",
  name: "Hộp giấy trắng",
  shape: "BOX",
  sortOrder: 3,
  status: "ACTIVE",
  version: 0,
};
const CELL = {
  id: "c1",
  printProductTypeId: CUP.id,
  productTypeCode: CUP.code,
  productTypeName: CUP.name,
  shape: "CUP",
  printLayout: "ONE_SIDE",
  effectiveMaxColours: 3,
  frameWidthMm: 60,
  safeTopMm: 3,
  safeBottomMm: 3,
  safeSideMm: 3,
  bleedMm: 3,
  version: 0,
};

describe("cellIssues — luật số đo theo hình dạng", () => {
  it("ly in một / hai mặt cần khung rộng", () => {
    expect(cellIssues(EMPTY_CELL, "CUP", "ONE_SIDE", 3)).toHaveProperty("frameWidthMm");
    expect(cellIssues({ ...EMPTY_CELL, frameWidthMm: "60" }, "CUP", "TWO_SIDES", 3)).toEqual({});
  });

  it("ly quấn quanh thân cần khe nối; khe hở phải > 0", () => {
    expect(cellIssues(EMPTY_CELL, "CUP", "FULL_WRAP", 3)).toHaveProperty("seamMode");
    expect(
      cellIssues({ ...EMPTY_CELL, seamMode: "GAP", seamGapMm: "0" }, "CUP", "FULL_WRAP", 3),
    ).toHaveProperty("seamGapMm");
    expect(
      cellIssues({ ...EMPTY_CELL, seamMode: "GLUE", seamGapMm: "13" }, "CUP", "FULL_WRAP", 3),
    ).toEqual({});
  });

  it.each(["BAG", "BOX"])("%s không cần khung, không cần khe", (shape) => {
    for (const layout of ["ONE_SIDE", "TWO_SIDES", "FULL_WRAP"])
      expect(cellIssues(EMPTY_CELL, shape, layout, 3)).toEqual({});
  });

  it("tối đa màu của ô không vượt của cách in; số mm tối đa 2 chữ số thập phân", () => {
    expect(cellIssues({ ...EMPTY_CELL, maxColours: "4" }, "BAG", "ONE_SIDE", 3)).toHaveProperty(
      "maxColours",
    );
    expect(cellIssues({ ...EMPTY_CELL, bleedMm: "3.125" }, "BAG", "ONE_SIDE", 3)).toHaveProperty(
      "bleedMm",
    );
  });
});

describe("cellSummary — hộp nói rõ in mặt nào", () => {
  it("ô của hộp luôn nói mặt được in, kể cả khi chưa có số đo nào", () => {
    expect(cellSummary(EMPTY_CELL, "BOX", "FULL_WRAP")).toBe("Cả sáu mặt");
    expect(cellSummary({ ...EMPTY_CELL, bleedMm: "3" }, "BOX", "ONE_SIDE")).toMatch(/^Mặt nắp · /);
    expect(cellSummary(EMPTY_CELL, "BAG", "FULL_WRAP")).toBe("");
  });
});

describe("toCellRequests / matrixRows / matrixChanged / cellErrorKeys", () => {
  const rows = matrixRows([CUP, BAG, BOX] as never, []);

  it("ô của hộp gửi không khung, không khe, cả khi số cũ còn sót", () => {
    const left = { ...EMPTY_CELL, frameWidthMm: "60", seamMode: "GLUE", seamGapMm: "13" };
    expect(toCellRequests({ [cellKey(BOX.id, "FULL_WRAP")]: left }, rows)).toEqual([
      expect.objectContaining({
        printProductTypeId: BOX.id,
        printLayout: "FULL_WRAP",
        frameWidthMm: null,
        frameHeightMm: null,
        seamMode: null,
        seamGapMm: null,
      }),
    ]);
  });

  it("chỉ gửi số đo hợp hình dạng: ly quấn quanh thân bỏ khung sót lại", () => {
    const body = toCellRequests(
      {
        [cellKey(CUP.id, "FULL_WRAP")]: {
          ...EMPTY_CELL,
          frameWidthMm: "60",
          seamMode: "GLUE",
          seamGapMm: "13",
        },
      },
      rows,
    );
    expect(body).toEqual([
      expect.objectContaining({
        printLayout: "FULL_WRAP",
        frameWidthMm: null,
        seamMode: "GLUE",
        seamGapMm: 13,
      }),
    ]);
  });

  it("loại đã tắt mà ô đã lưu còn trỏ tới vẫn có hàng (để bỏ ô)", () => {
    const withInactive = matrixRows([BAG] as never, [CELL] as never);
    expect(withInactive.map((row) => [row.code, row.inactive])).toEqual([
      ["BAG_KRAFT_BROWN", false],
      ["CUP_PAPER_WHITE", true],
    ]);
  });

  it("matrixChanged so nội dung, không so thứ tự khoá", () => {
    const a = { x: EMPTY_CELL, y: EMPTY_CELL };
    expect(matrixChanged(a, { y: EMPTY_CELL, x: EMPTY_CELL })).toBe(false);
    expect(matrixChanged(a, { x: EMPTY_CELL })).toBe(true);
  });

  it("cellErrorKeys: cells[1].frameWidthMm → khoá ô của phần tử thứ 2 đã gửi", () => {
    const sent = [
      { printProductTypeId: BAG.id, printLayout: "ONE_SIDE" },
      { printProductTypeId: CUP.id, printLayout: "TWO_SIDES" },
    ];
    expect(cellErrorKeys({ "cells[1].frameWidthMm": "Khung quá rộng" }, sent)).toEqual({
      [cellKey(CUP.id, "TWO_SIDES")]: "Khung quá rộng",
    });
  });
});

const ID = "07c171b7-d081-1cf7-6d2b-1d245df2d923";
const METHOD = {
  id: ID,
  code: "SCREEN",
  name: "In lụa",
  status: "ACTIVE",
  version: 3,
  inkMode: "SPOT",
  maxColours: 3,
  whiteInk: true,
  whiteCounts: true,
  whiteUnderbase: true,
  toneMode: "SOLID",
  specialInks: false,
  overLimitPolicy: "BLOCK",
  taperedCupArtwork: "FLAT_DEVELOPED",
  sortOrder: 10,
  cells: [CELL],
  usage: { variants: 1 },
};
const IMPACT = {
  templatesLosing: 0,
  templatesChanging: 0,
  templatesGaining: 2,
  variantsLosing: 0,
  variantsChanging: 0,
  variantsGaining: 2,
};

function openEditor(put: () => unknown = () => METHOD) {
  const api = mockApi("PRODUCTION_COORDINATOR", {
    get: {
      [`/print-methods/${ID}`]: () => METHOD,
      "/print-product-types": () => [CUP, BAG, BOX],
    },
    post: { [`/print-methods/${ID}/impact`]: () => IMPACT },
    put: { [`/print-methods/${ID}`]: put },
  });
  renderScreen(<PrintMethodEditor id={ID} />, "PRODUCTION_COORDINATOR");
  return api;
}

describe("Ma trận trong form cách in", () => {
  it("Áp dụng / Enter trong hộp sửa ô chỉ đóng hộp đó, không chạy luồng lưu của form cách in", async () => {
    const api = openEditor();
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "Sửa số đo — In Một mặt trên Ly giấy trắng" }),
    );
    let cell = await screen.findByRole("dialog", { name: /Ly giấy trắng/ });
    const bleed = within(cell).getByLabelText("Lề tràn (mm)");
    await user.clear(bleed);
    await user.type(bleed, "0");
    await user.click(within(cell).getByRole("button", { name: "Áp dụng" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: /Ly giấy trắng/ })).toBeNull());

    await user.click(
      screen.getByRole("button", { name: "Sửa số đo — In Một mặt trên Ly giấy trắng" }),
    );
    cell = await screen.findByRole("dialog", { name: /Ly giấy trắng/ });
    await user.type(within(cell).getByLabelText("Lề tràn (mm)"), "{Enter}");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: /Ly giấy trắng/ })).toBeNull());

    expect(screen.queryByRole("dialog", { name: "Lưu thay đổi cách in?" })).toBeNull();
    expect(api.post).not.toHaveBeenCalledWith(
      `/print-methods/${ID}/impact`,
      expect.anything(),
      expect.anything(),
    );
    expect(api.put).not.toHaveBeenCalled();
  });

  it("bật ô túi một mặt → Lưu: xem tác động (thêm 2 mẫu, bản chờ duyệt 'không rõ') rồi PUT kèm cells", async () => {
    const api = openEditor();
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("checkbox", { name: "In Một mặt trên Túi kraft nâu" }),
    );
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    const dialog = await screen.findByRole("dialog", { name: "Lưu thay đổi cách in?" });
    expect(
      await within(dialog).findByText(/2 mẫu \(2 quy cách\) có thêm cách in này/),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Bản chờ duyệt có thể phải xuất lại: không rõ/),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Lưu" }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const body = api.put.mock.calls[0]?.[1] as {
      cells: { printProductTypeId: string; printLayout: string }[];
    };
    expect(
      body.cells.map((cell) => `${cell.printProductTypeId}|${cell.printLayout}`).sort(),
    ).toEqual([`${BAG.id}|ONE_SIDE`, `${CUP.id}|ONE_SIDE`]);
    const impactBody = api.post.mock.calls.find(
      ([url]) => url === `/print-methods/${ID}/impact`,
    )?.[1];
    expect(impactBody).toEqual(body);
  });

  it("bật ô hộp: tên ô gọi đúng mặt của hộp, bật xong ô ghi mặt được in", async () => {
    openEditor();
    const user = userEvent.setup();
    const all = await screen.findByRole("checkbox", { name: "In Cả sáu mặt trên Hộp giấy trắng" });
    expect(
      screen.getByRole("checkbox", { name: "In Mặt nắp trên Hộp giấy trắng" }),
    ).not.toBeChecked();
    await user.click(all);
    expect(screen.getByText("Cả sáu mặt")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Sửa số đo — In Cả sáu mặt trên Hộp giấy trắng" }),
    );
    const dialog = await screen.findByRole("dialog", { name: /Hộp giấy trắng/ });
    expect(dialog).toHaveAccessibleName(/Cả sáu mặt/);
    // không khung, không khe nối: hai số đó chỉ của ly
    expect(within(dialog).queryByLabelText(/Khung/)).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText("Lề tràn (mm)")).toBeInTheDocument();
  });

  it("chỉ sửa đặc tả → không gửi cells (ma trận giữ nguyên)", async () => {
    const api = openEditor();
    const user = userEvent.setup();
    const name = await screen.findByLabelText(/^Tên cách in/);
    await user.type(name, " phẳng");
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    const dialog = await screen.findByRole("dialog", { name: "Lưu thay đổi cách in?" });
    await user.click(within(dialog).getByRole("button", { name: "Lưu" }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put.mock.calls[0]?.[1]).not.toHaveProperty("cells");
  });

  it("bật ô ly quấn quanh thân mà chưa nhập khe nối → không gửi, báo ô chưa đúng", async () => {
    const api = openEditor();
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("checkbox", { name: "In Quấn quanh thân trên Ly giấy trắng" }),
    );
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText("Có ô ma trận chưa đúng — xem ô tô đỏ.")).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("lỗi BE cells[i] (PRINT_RULE_INVALID) hiện ngay trên đúng ô", async () => {
    openEditor(() => {
      throw apiError(400, "PRINT_RULE_INVALID", {
        "cells[1].frameWidthMm": "Khung rộng hơn dải in",
      });
    });
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("checkbox", { name: "In Một mặt trên Túi kraft nâu" }),
    );
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    const dialog = await screen.findByRole("dialog", { name: "Lưu thay đổi cách in?" });
    await user.click(within(dialog).getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText("Khung rộng hơn dải in")).toBeInTheDocument();
  });
});
