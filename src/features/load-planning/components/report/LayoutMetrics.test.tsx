import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LAYOUT_40HC, LAYOUT_PICKUP_KIT } from "../../__fixtures__/layouts";
import { summarizeLayouts } from "../../selectors";

import { LayoutMetrics } from "./LayoutMetrics";
import { MetricsStrip } from "./MetricsStrip";

const valueOf = (label: string) => screen.getByText(label).nextElementSibling;

describe("LayoutMetrics", () => {
  it("shows vehicles, pieces, volume, utilisation, weight and unplaced for a plan", () => {
    render(<LayoutMetrics summary={summarizeLayouts([LAYOUT_PICKUP_KIT], 0)} />);
    expect(valueOf("Số xe")).toHaveTextContent("1");
    expect(valueOf("Số thùng")).toHaveTextContent("23");
    expect(valueOf("Thể tích dùng")).toHaveTextContent(/^\d+,\d{2} m³$/);
    expect(valueOf("Lấp đầy thể tích")).toHaveTextContent(/%$/);
    expect(valueOf("Khối lượng")).toHaveTextContent("133 / 1.000 kg");
    expect(valueOf("Chưa xếp")).toHaveTextContent("0");
  });

  it("tones unplaced pieces as a problem", () => {
    render(<LayoutMetrics summary={summarizeLayouts([LAYOUT_40HC], 15)} />);
    expect(valueOf("Chưa xếp")).toHaveClass("text-danger");
  });

  it("tones utilisation: good when the 40HC is well filled, a warning under 50%", () => {
    const { unmount } = render(<LayoutMetrics summary={summarizeLayouts([LAYOUT_40HC])} />);
    expect(valueOf("Lấp đầy thể tích")).toHaveClass("text-positive-ink"); // 438 kiện ≈ 63% thể tích
    unmount();
    render(<LayoutMetrics summary={summarizeLayouts([LAYOUT_PICKUP_KIT])} />);
    expect(valueOf("Lấp đầy thể tích")).toHaveClass("text-warning-ink");
  });

  it("tones the weight as a problem when ONE vehicle is overloaded even though the totals fit", () => {
    const heavy = { ...LAYOUT_PICKUP_KIT, seq: 1, usedWeightKg: 1200, maxPayloadKg: 1000 };
    const light = { ...LAYOUT_PICKUP_KIT, seq: 2, usedWeightKg: 100, maxPayloadKg: 5000 };
    render(<LayoutMetrics summary={summarizeLayouts([heavy, light])} />);
    expect(valueOf("Khối lượng")).toHaveTextContent("1.300 / 6.000 kg");
    expect(valueOf("Khối lượng")).toHaveClass("text-danger");
  });

  it("tones an overweight plan as a problem", () => {
    render(
      <LayoutMetrics summary={summarizeLayouts([{ ...LAYOUT_PICKUP_KIT, maxPayloadKg: 100 }])} />,
    );
    expect(valueOf("Khối lượng")).toHaveClass("text-danger");
  });
});

describe("MetricsStrip", () => {
  it("renders label/value pairs with an optional icon and the default tone", () => {
    render(
      <MetricsStrip
        items={[
          { label: "A", value: "1", icon: <svg data-testid="icon" /> },
          { label: "B", value: "2" },
        ]}
      />,
    );
    expect(valueOf("A")).toHaveClass("text-ink-primary");
    expect(screen.getAllByTestId("icon")).toHaveLength(1);
    expect(valueOf("B")).toHaveTextContent("2");
  });
});
