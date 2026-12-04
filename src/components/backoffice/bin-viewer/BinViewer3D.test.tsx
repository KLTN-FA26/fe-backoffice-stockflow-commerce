import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { BinViewer3D } from "./BinViewer3D";

/** jsdom không có WebGL: mock fiber / drei, kiểm lớp DOM bao quanh. Hình học ở `bin-scene.test.ts`. */
vi.mock("@react-three/fiber", () => ({
  Canvas: () => <div data-testid="canvas" />,
  useThree: () => ({}),
}));
vi.mock("@react-three/drei", () => ({
  Edges: () => null,
  Html: () => null,
  OrbitControls: () => null,
}));
vi.mock("@/components/theme-provider", () => ({
  useTheme: () => ({ theme: "light", toggleTheme: () => {} }),
}));

const BIN = { widthMm: 1200, lengthMm: 800, heightMm: 900 };
const CARTONS = [
  {
    id: "a",
    label: "LPN-A",
    xMm: 10,
    yMm: 10,
    zMm: 0,
    widthMm: 600,
    lengthMm: 400,
    heightMm: 400,
    tone: "incoming" as const,
  },
];

describe("BinViewer3D", () => {
  it("renders a labelled region, the illustration caption and the view buttons", () => {
    render(<BinViewer3D code="HCM-A01-1-A" bin={BIN} cartons={CARTONS} />);
    expect(screen.getByRole("group", { name: "Mô hình 3D ô kệ HCM-A01-1-A" })).toBeInTheDocument();
    expect(screen.getByText(/chỉ mang tính minh hoạ/i)).toBeInTheDocument();
    expect(screen.getByTestId("canvas")).toBeInTheDocument();
    for (const name of ["Chéo", "Trước", "Trên"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("says when the level limits no height", () => {
    render(<BinViewer3D code="X" bin={{ ...BIN, heightMm: null }} cartons={CARTONS} />);
    expect(screen.getByText(/không giới hạn chiều cao/i)).toBeInTheDocument();
  });

  it("keeps working when a view button is clicked", async () => {
    render(<BinViewer3D code="X" bin={BIN} cartons={CARTONS} />);
    await userEvent.click(screen.getByRole("button", { name: "Trên" }));
    expect(screen.getByTestId("canvas")).toBeInTheDocument();
  });
});
