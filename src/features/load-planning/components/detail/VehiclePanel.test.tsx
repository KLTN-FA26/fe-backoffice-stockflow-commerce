import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LOAD_PLAN_PRINT_LABELS, UI_LABELS } from "@/constants";
import { api } from "@/lib/api/client";
import { renderWithProviders as render } from "@/test/render";

import { LAYOUT_PICKUP_KIT } from "../../__fixtures__/layouts";
import { PLAN_ID, vehicleOfLayout } from "../../__fixtures__/plans";
import { VehiclePanel } from "./VehiclePanel";

vi.mock("../viewer/VehicleViewer", () => ({ VehicleViewer: () => <div data-testid="viewer" /> }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const MORE = UI_LABELS.loadPlan.detail.vehicleMoreActions;
const openMenu = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: MORE }));

const props = {
  planId: PLAN_ID,
  canDownloadSheet: true,
  vehicle: vehicleOfLayout({ ...LAYOUT_PICKUP_KIT, seq: 2 }),
  layout: undefined,
  colorMap: new Map<string, string>(),
  pending: false,
  canDrop: false,
  onRecalculate: () => {},
  onDrop: () => {},
};

describe("VehiclePanel — split button (main + ▾)", () => {
  const RECALC = UI_LABELS.loadPlan.detail.actions.recalculate;
  const EDIT = UI_LABELS.loadPlan.editor.open;
  const href = `/admin/load-plans/${PLAN_ID}/vehicles/2/print`;

  it("manual edit allowed: main = 'Chỉnh xếp tay' (calls onEditPlacements); recalculate and print wait in the ▾ list", async () => {
    const user = userEvent.setup();
    const onEditPlacements = vi.fn();
    render(
      <VehiclePanel
        {...props}
        canRecalculate
        canEditPlacements
        onEditPlacements={onEditPlacements}
      />,
    );
    await user.click(screen.getByRole("button", { name: EDIT }));
    expect(onEditPlacements).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: RECALC })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: LOAD_PLAN_PRINT_LABELS.printButton }),
    ).not.toBeInTheDocument();
    await openMenu(user);
    expect(screen.getByRole("button", { name: RECALC })).toBeVisible();
    expect(screen.getByRole("link", { name: LOAD_PLAN_PRINT_LABELS.printButton })).toHaveAttribute(
      "href",
      href,
    );
  });

  it("not editable: main = 'In phiếu xếp hàng' (a link), no 'Chỉnh xếp tay' anywhere", async () => {
    const user = userEvent.setup();
    render(<VehiclePanel {...props} canRecalculate={false} />);
    expect(screen.getByRole("link", { name: LOAD_PLAN_PRINT_LABELS.printButton })).toHaveAttribute(
      "href",
      href,
    );
    expect(screen.queryByRole("button", { name: EDIT })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: RECALC })).not.toBeInTheDocument();
    await openMenu(user);
    expect(screen.queryByRole("button", { name: EDIT })).not.toBeInTheDocument();
  });

  it("canEditPlacements without a handler falls back to the print main button", () => {
    render(<VehiclePanel {...props} canRecalculate canEditPlacements />);
    expect(screen.getByRole("link", { name: LOAD_PLAN_PRINT_LABELS.printButton })).toBeVisible();
    expect(screen.queryByRole("button", { name: EDIT })).not.toBeInTheDocument();
  });

  it("nothing else to offer: just the main button, no ▾", () => {
    render(<VehiclePanel {...props} canRecalculate={false} canDownloadSheet={false} />);
    expect(screen.getByRole("link", { name: LOAD_PLAN_PRINT_LABELS.printButton })).toBeVisible();
    expect(screen.queryByRole("button", { name: MORE })).not.toBeInTheDocument();
  });

  it("the recalculate item is disabled while a recalculation runs", async () => {
    const user = userEvent.setup();
    render(<VehiclePanel {...props} canRecalculate pending />);
    await openMenu(user);
    expect(screen.getByRole("button", { name: RECALC })).toBeDisabled();
  });

  it("calls onRecalculate from the ▾ list", async () => {
    const user = userEvent.setup();
    const onRecalculate = vi.fn();
    render(<VehiclePanel {...props} canRecalculate onRecalculate={onRecalculate} />);
    await openMenu(user);
    await user.click(screen.getByRole("button", { name: RECALC }));
    expect(onRecalculate).toHaveBeenCalledTimes(1);
  });
});

describe("VehiclePanel — loading-sheet PDF (WF4-PDF-PRINT-1118)", () => {
  it("'Tải PDF' (in the ▾ list) gọi endpoint của đúng xe và lưu file BE trả về; trang in vẫn còn", async () => {
    const pdf = new Blob(["%PDF"], { type: "application/pdf" });
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({
      data: pdf,
      headers: { "content-disposition": 'attachment; filename="loading-sheet-LP-1-vehicle2.pdf"' },
    });
    const create = vi.fn(() => "blob:sheet");
    vi.stubGlobal("URL", { createObjectURL: create, revokeObjectURL: vi.fn() });
    const saved: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push(this.download);
    });

    const user = userEvent.setup();
    render(<VehiclePanel {...props} canRecalculate={false} />);
    expect(screen.getByRole("link", { name: LOAD_PLAN_PRINT_LABELS.printButton })).toBeVisible();
    await openMenu(user);
    await user.click(screen.getByRole("button", { name: LOAD_PLAN_PRINT_LABELS.pdfButton }));

    await waitFor(() => expect(saved).toEqual(["loading-sheet-LP-1-vehicle2.pdf"]));
    expect(get.mock.calls[0]?.[0]).toBe(
      `/fulfillment/load-plans/${PLAN_ID}/vehicles/2/loading-sheet.pdf`,
    );
    expect(get.mock.calls[0]?.[1]).toMatchObject({ responseType: "blob" });
    expect(create).toHaveBeenCalledWith(pdf);
  });
});

describe("VehiclePanel — loading-sheet PDF gating by plan status", () => {
  it("không có nút 'Tải PDF' khi kế hoạch chưa chốt hoặc đã huỷ (canDownloadSheet = false); trang in vẫn còn", async () => {
    const user = userEvent.setup();
    render(<VehiclePanel {...props} canDownloadSheet={false} canRecalculate />);
    await openMenu(user);
    expect(
      screen.queryByRole("button", { name: LOAD_PLAN_PRINT_LABELS.pdfButton }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: LOAD_PLAN_PRINT_LABELS.printButton })).toBeVisible();
  });
});

describe("VehiclePanel — drop from plan (SCRUM-474 UNLOAD-DROP)", () => {
  const DROP = UI_LABELS.shipping.ftl.controlledCancel.drop.button;

  it("shows 'Bỏ xe khỏi kế hoạch' only when the lifecycle allows it, last in the list, and calls onDrop", async () => {
    const user = userEvent.setup();
    const onDrop = vi.fn();
    const { rerender } = render(<VehiclePanel {...props} canRecalculate={false} />);
    await openMenu(user);
    expect(screen.queryByRole("button", { name: DROP })).not.toBeInTheDocument();

    rerender(<VehiclePanel {...props} canRecalculate={false} canDrop onDrop={onDrop} />);
    const items = screen.getAllByRole("button").map((b) => b.textContent);
    expect(items.at(-1)).toContain(DROP);
    await user.click(screen.getByRole("button", { name: DROP }));
    expect(onDrop).toHaveBeenCalledTimes(1);
  });
});

describe("VehiclePanel — change vehicle type", () => {
  const CHANGE = UI_LABELS.loadPlan.detail.actions.changeVehicle;

  it("shows 'Đổi loại xe' only when allowed, and calls onEditInputs", async () => {
    const user = userEvent.setup();
    const onEditInputs = vi.fn();
    const { rerender } = render(
      <VehiclePanel {...props} canRecalculate onEditInputs={onEditInputs} />,
    );
    await openMenu(user);
    expect(screen.queryByRole("button", { name: CHANGE })).not.toBeInTheDocument();

    rerender(<VehiclePanel {...props} canRecalculate canEditInputs onEditInputs={onEditInputs} />);
    await user.click(screen.getByRole("button", { name: CHANGE }));
    expect(onEditInputs).toHaveBeenCalledTimes(1);
  });
});

describe("VehiclePanel — read-only preview (XEP-THU)", () => {
  it("hides the print link when it is told the plan on screen is not the saved one", () => {
    const { rerender } = render(<VehiclePanel {...props} canRecalculate={false} />);
    expect(screen.getByRole("link", { name: LOAD_PLAN_PRINT_LABELS.printButton })).toBeVisible();
    rerender(<VehiclePanel {...props} canRecalculate={false} canPrint={false} />);
    expect(screen.queryByRole("link", { name: LOAD_PLAN_PRINT_LABELS.printButton })).toBeNull();
  });
});
