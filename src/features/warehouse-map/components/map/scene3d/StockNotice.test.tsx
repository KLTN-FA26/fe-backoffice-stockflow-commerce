import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { UI_LABELS } from "@/constants";

import { PackingNotes } from "./PackingNotes";
import { StockNotice } from "./StockNotice";

const S = UI_LABELS.warehouseMap.map.scene;
const quiet = { partial: null, failed: false, packingFailed: false, packingForbidden: false };

describe("StockNotice — điều toàn cảnh không vẽ đủ (BR-05)", () => {
  it("không có gì để báo thì không vẽ", () => {
    const { container } = render(<StockNotice {...quiet} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("thùng lỗi không che việc tồn chỉ đọc một phần: mỗi điều một dòng", () => {
    render(<StockNotice {...quiet} packingFailed partial={{ shown: 500, total: 812 }} />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent(S.overviewPackingFailed);
    expect(status).toHaveTextContent("812");
  });

  it("thiếu quyền xem thùng thì nói ra, không để kho trông như trống", () => {
    render(<StockNotice {...quiet} packingForbidden />);
    expect(screen.getByRole("status")).toHaveTextContent(S.overviewPackingForbidden);
  });
});

describe("PackingNotes — thẻ kệ", () => {
  it("thiếu quyền xem thùng → báo thiếu quyền thay vì im lặng", () => {
    render(
      <PackingNotes packing={{ forbidden: true, isLoading: false, isError: false, gaps: null }} />,
    );
    expect(screen.getByText(S.packingForbidden)).toBeInTheDocument();
  });
});
