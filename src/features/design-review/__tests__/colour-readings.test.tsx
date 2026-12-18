/**
 * Số đo màu ảnh BE ghi kèm cờ "Cần soát" (`review_flags`, BE `DesignSubmissionService.flags` / `InkCheck`) — đọc ra và
 * hiện cho người duyệt: kiểu ảnh, số mực đo so với khai, các màu đo được, số màu ước tính.
 */

import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/render";

import { colourEstimate, colourReadingOf } from "../colour-readings";
import { DesignPrintPanel } from "../components/detail/DesignPrintPanel";

import type { Design, DesignPrint } from "../types";

/** Cờ thật BE ghi khi gửi logo 2 màu phẳng mà khách khai 0 mực (bản LYDEMO-8OZ, in lụa một mặt). */
const FLAT_FLAG = {
  rule: "COLOR_COUNT_UNCERTAIN",
  surfaceCode: "BODY",
  elementId: "9e9406c2-dc64-4cfd-8ebc-f2c5583bd0c6",
  estimated: 3,
  limit: 3,
  message: "The image measures 2 inks (FLAT); 0 were declared",
  values: {
    cause: "FEWER_INKS_DECLARED",
    verdict: "SUSPECT",
    estimated: 3,
    limit: 3,
    declaredInks: 0,
    measuredInks: 2,
    measuredTone: "FLAT",
    measuredColours: ["#C2ABBD", "#6B4272"],
  },
};
/** Logo hoa đổ bóng 3D: máy đo ra ảnh chuyển màu, ước tính vượt giới hạn in lụa. */
const CONTINUOUS_FLAG = {
  ...FLAT_FLAG,
  estimated: 5,
  values: {
    ...FLAT_FLAG.values,
    cause: "MEASURED_TONE_UNSURE",
    verdict: "UNSURE",
    estimated: 5,
    measuredInks: 4,
    measuredTone: "CONTINUOUS",
    measuredColours: ["#C2ABBD", "#6B4272", "#D5C3D2", "#5C4553"],
  },
};

const print = (flags: Record<string, unknown>[], counted = 1): DesignPrint =>
  ({
    methodCode: "SCREEN",
    methodName: "In lụa",
    layout: "ONE_SIDE",
    countedColours: counted,
    reviewFlags: flags,
    maxColours: 3,
    overLimitPolicy: "BLOCK",
    confirmed: null,
  }) as DesignPrint;

describe("colourReadingOf / colourEstimate", () => {
  it("đọc kiểu ảnh, số mực đo, số mực khai và các màu đo được", () => {
    expect(colourReadingOf(FLAT_FLAG)).toEqual({
      tone: "FLAT",
      measuredInks: 2,
      declaredInks: 0,
      colours: ["#C2ABBD", "#6B4272"],
    });
  });

  it("cờ không mang số đo ảnh → null; màu sai dạng bị bỏ", () => {
    expect(colourReadingOf({ rule: "CROSSES_SAFE_AREA", surfaceCode: "BODY" })).toBeNull();
    expect(
      colourReadingOf({ values: { measuredInks: 1, measuredColours: ["#ABC", 7, "#112233"] } })
        ?.colours,
    ).toEqual(["#112233"]);
  });

  it("ước tính chỉ trả khi lớn hơn số đếm theo lời khai — lấy lớn nhất các cờ", () => {
    expect(colourEstimate(print([FLAT_FLAG, CONTINUOUS_FLAG]))).toBe(5);
    expect(colourEstimate(print([FLAT_FLAG], 3))).toBeNull();
    expect(colourEstimate(print([]))).toBeNull();
    expect(colourEstimate(null)).toBeNull();
  });
});

const design = (p: DesignPrint) => ({ print: p }) as Design;

describe("DesignPrintPanel — số đo màu ảnh", () => {
  it("logo phẳng: số màu khách chọn + số hệ thống đo, dưới cờ là kiểu ảnh + số màu đo/chọn + các màu đo được", () => {
    renderWithProviders(<DesignPrintPanel design={design(print([FLAT_FLAG]))} />);
    expect(screen.getByText("1 màu · cách in cho tối đa 3")).toBeInTheDocument();
    expect(screen.getByText("Hệ thống đo từ ảnh")).toBeInTheDocument();
    expect(screen.getByText("khoảng 3 màu")).toBeInTheDocument();
    expect(
      screen.getByText("Hệ thống đo ảnh: màu phẳng · 2 màu · khách chọn 0 màu cho ảnh này"),
    ).toBeInTheDocument();
    const colours = screen.getByRole("list", { name: "Màu đo được từ ảnh" });
    expect(
      within(colours)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual(["#C2ABBD", "#6B4272"]);
    expect(screen.queryByText(/Ảnh chuyển màu/)).toBeNull();
  });

  it("ảnh chuyển màu: nhắc cách in mực đặc không in được, ước tính vượt giới hạn tô đỏ", () => {
    renderWithProviders(<DesignPrintPanel design={design(print([CONTINUOUS_FLAG]))} />);
    expect(screen.getByText(/Hệ thống đo ảnh: ảnh chụp \/ chuyển màu · 4 màu/)).toBeInTheDocument();
    expect(screen.getByText(/Ảnh chuyển màu: cách in chỉ in mực đặc/)).toBeInTheDocument();
    expect(screen.getByText("khoảng 5 màu")).toHaveClass("text-danger");
  });
});
