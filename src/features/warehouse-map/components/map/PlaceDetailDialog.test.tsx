import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";
import { renderWithProviders } from "@/test/render";

import { LAYOUT } from "../../__fixtures__/layout";
import { PlaceDetailDialog } from "./PlaceDetailDialog";

const OPEN_SHELF = UI_LABELS.warehouseMap.print.openShelf;
const OPEN_BIN = UI_LABELS.warehouseMap.panel.openBin;
const [a01, z99] = LAYOUT.shelves;
const rcv = LAYOUT.areas[0];
if (!a01 || !z99 || !rcv) throw new Error("fixture thiếu kệ / khu");

describe("chi tiết kệ — in nhãn cấp kệ (docs 06 §4.3)", () => {
  it("kệ đang dùng: có nút In nhãn kệ", async () => {
    const onPrint = vi.fn();
    renderWithProviders(
      <PlaceDetailDialog
        place={{ kind: "shelf", shelf: a01 }}
        zones={LAYOUT.zones}
        onPrintLabels={onPrint}
        onClose={() => {}}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: OPEN_SHELF }));
    expect(onPrint).toHaveBeenCalled();
  });

  it("kệ ngừng dùng (BR-17: không có nhãn) và khu vực: không có nút", () => {
    const { unmount } = renderWithProviders(
      <PlaceDetailDialog
        place={{ kind: "shelf", shelf: z99 }}
        zones={LAYOUT.zones}
        onPrintLabels={() => {}}
        onClose={() => {}}
      />,
    );
    expect(screen.queryByRole("button", { name: OPEN_SHELF })).not.toBeInTheDocument();
    unmount();
    renderWithProviders(
      <PlaceDetailDialog
        place={{ kind: "area", area: rcv }}
        zones={LAYOUT.zones}
        onPrintLabels={() => {}}
        onClose={() => {}}
      />,
    );
    expect(screen.queryByRole("button", { name: OPEN_SHELF })).not.toBeInTheDocument();
  });
});

describe("chi tiết kệ — mặt đứng kệ có tem bin (BR-10)", () => {
  it("mỗi bin một tem: QR + mã vạch Code 128 của mã vị trí, xếp theo tầng", () => {
    renderWithProviders(
      <PlaceDetailDialog
        place={{ kind: "shelf", shelf: a01 }}
        zones={LAYOUT.zones}
        onClose={() => {}}
      />,
    );
    const P = UI_LABELS.warehouseMap.panel;
    const bins = a01.levels.flatMap((level) => level.bins);
    expect(bins.length).toBeGreaterThan(0);
    for (const bin of bins) {
      expect(screen.getByRole("img", { name: P.binQr(bin.locationCode) })).toBeInTheDocument();
      expect(screen.getByRole("img", { name: P.binBarcode(bin.locationCode) })).toBeInTheDocument();
    }
    for (const level of a01.levels) {
      expect(screen.getByRole("listitem", { name: P.level(level.levelIndex) })).toBeInTheDocument();
    }
  });
});

describe("chi tiết kệ — bấm vào tem bin mở chi tiết vị trí", () => {
  it("có binHref → cả tem là link tới đúng đích; không có → tem không bấm được", () => {
    const bin = a01.levels[0]?.bins[0];
    if (!bin) throw new Error("fixture thiếu bin");
    const { unmount } = renderWithProviders(
      <PlaceDetailDialog
        place={{ kind: "shelf", shelf: a01 }}
        zones={LAYOUT.zones}
        binHref={(code) => `/vi-tri?open=${code}`}
        onClose={() => {}}
      />,
    );
    expect(screen.getByRole("link", { name: OPEN_BIN(bin.locationCode) })).toHaveAttribute(
      "href",
      `/vi-tri?open=${bin.locationCode}`,
    );
    unmount();
    renderWithProviders(
      <PlaceDetailDialog
        place={{ kind: "shelf", shelf: a01 }}
        zones={LAYOUT.zones}
        onClose={() => {}}
      />,
    );
    expect(
      screen.queryByRole("link", { name: OPEN_BIN(bin.locationCode) }),
    ).not.toBeInTheDocument();
  });
});
