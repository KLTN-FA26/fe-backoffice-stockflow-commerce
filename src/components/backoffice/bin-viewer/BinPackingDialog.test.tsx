import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { beBinPackingSchema } from "@/lib/domain/bin-packing";
import { BIN_PACKING_FIXTURE } from "@/test/bin-packing";

import { BinPackingDialog } from "./BinPackingDialog";

vi.mock("./BinViewer", () => ({
  BinViewer: ({ code }: { code: string }) => <div data-testid="viewer">{code}</div>,
}));

const packing = beBinPackingSchema.parse(BIN_PACKING_FIXTURE);
const ok = { data: packing, isPending: false, isError: false, error: null, refetch: vi.fn() };

describe("BinPackingDialog", () => {
  it("shows the verdict with the refusal, the fill, the 3D view and the cartons left", () => {
    render(<BinPackingDialog locationCode="HCM-A01-1-A" query={ok} onClose={() => {}} />);
    expect(screen.getByRole("dialog", { name: "Xếp thử ô kệ HCM-A01-1-A" })).toBeInTheDocument();
    expect(screen.getByText("Không lọt")).toBeInTheDocument();
    expect(screen.getByText("Vượt hệ số sử dụng của kho")).toBeInTheDocument();
    expect(screen.getByText("37,5% thể tích")).toBeInTheDocument();
    expect(screen.getByText("Tối đa 70% (hệ số sử dụng của kho)")).toBeInTheDocument();
    expect(screen.getByText("Khe hở 20 mm")).toBeInTheDocument();
    expect(screen.getByTestId("viewer")).toHaveTextContent("HCM-A01-1-A");
    expect(screen.getByText("Thùng không xếp được (1)")).toBeInTheDocument();
    expect(screen.getByText("LPN-NEW")).toBeInTheDocument();
    expect(screen.getByText("Hết chỗ")).toBeInTheDocument();
  });

  it("a refusal without a cause (older BE) falls back to the refusal's text", () => {
    const { refusalCause: _cause, ...older } = BIN_PACKING_FIXTURE;
    const parsed = beBinPackingSchema.parse(older);
    render(
      <BinPackingDialog
        locationCode="HCM-A01-1-A"
        query={{ ...ok, data: parsed }}
        onClose={() => {}}
      />,
    );
    expect(screen.getByText(/không còn chỗ xếp thùng/i)).toBeInTheDocument();
  });

  it("an undrawable bin says so instead of drawing", () => {
    const undrawable = beBinPackingSchema.parse({ locationCode: "X", drawable: false, fits: true });
    render(
      <BinPackingDialog locationCode="X" query={{ ...ok, data: undrawable }} onClose={() => {}} />,
    );
    expect(screen.getByText("Lọt")).toBeInTheDocument();
    expect(screen.getByText(/chưa khai rộng \/ dài/i)).toBeInTheDocument();
    expect(screen.queryByTestId("viewer")).not.toBeInTheDocument();
  });

  it("an error offers a retry", async () => {
    const refetch = vi.fn();
    render(
      <BinPackingDialog
        locationCode="X"
        query={{ data: undefined, isPending: false, isError: true, error: new Error("x"), refetch }}
        onClose={() => {}}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(refetch).toHaveBeenCalled();
  });
});
