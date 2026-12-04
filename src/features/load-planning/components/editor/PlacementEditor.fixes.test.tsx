import { cleanup, configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { onePlan, openEditor, renderEditor, stoolButtons } from "../../__fixtures__/editor-screen";
import { LOAD_PLAN_ACTORS as ACTORS } from "../../__fixtures__/render-plan";

// jsdom không có WebGL: khung 3D thay bằng nút cho từng kiện (như PlacementEditor.test)
vi.mock("./EditorViewer", () => ({
  EditorViewer: (props: {
    vehicle: { boxes: { ref: string; label: string }[] };
    onBoxPick: (ref: string, additive: boolean) => void;
  }) => (
    <div data-testid="editor-viewer">
      {props.vehicle.boxes.map((box) => (
        <button
          key={box.ref}
          type="button"
          onClick={(event) => props.onBoxPick(box.ref, event.shiftKey)}
        >{`kiện ${box.label}`}</button>
      ))}
    </div>
  ),
}));
vi.mock("../viewer/VehicleViewer", () => ({ VehicleViewer: () => <div data-testid="viewer" /> }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// Opening the editor loads the plan, layouts and vehicle types: allow for a busy CI machine
configure({ asyncUtilTimeout: 5000 });

const E = UI_LABELS.loadPlan.editor;
const N = E.selection.nudge;

async function nudgeOnce(user: ReturnType<typeof userEvent.setup>) {
  await user.click(stoolButtons()[0]);
  await user.click(screen.getByRole("button", { name: N.toDoor }));
}

describe("save feedback is where the Save button is (BUG-02, UX-16)", () => {
  it("a failed save shows its alert inside the sticky bar that holds the Save button", async () => {
    const user = userEvent.setup();
    renderEditor(ACTORS.dispatcher, onePlan(), {
      put: () => {
        throw new ApiError(500, "INTERNAL_ERROR", "boom");
      },
    });
    await openEditor(user);
    await nudgeOnce(user);
    const save = screen.getByRole("button", { name: E.save.save });
    await user.click(save);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(E.save.error);
    const bar = save.closest(".sticky");
    expect(bar).not.toBeNull();
    expect(bar).toContainElement(alert);
  });

  it("a rejected action (blocked nudge) is announced in the same bar, not above the 3D view", async () => {
    const user = userEvent.setup();
    renderEditor(ACTORS.dispatcher);
    await openEditor(user);
    await user.click(stoolButtons()[2]);
    for (let i = 0; i < 3; i += 1) await user.click(screen.getByRole("button", { name: N.toDoor }));
    const notice = await screen.findByText("Kiện đã sát vật cản, không nhích thêm được.");
    expect(screen.getByRole("button", { name: E.save.save }).closest(".sticky")).toContainElement(
      notice,
    );
    // …and it goes away once the selection changes
    await user.click(stoolButtons()[0]);
    expect(
      screen.queryByText("Kiện đã sát vật cản, không nhích thêm được."),
    ).not.toBeInTheDocument();
  });
});

describe("unsaved edits and in-app navigation (BUG-01)", () => {
  it("clicking a link while dirty asks to discard first; 'Tiếp tục chỉnh sửa' keeps the edit", async () => {
    const user = userEvent.setup();
    renderEditor(ACTORS.dispatcher);
    await openEditor(user);
    const outside = document.createElement("a");
    outside.href = "/admin/loads";
    outside.textContent = "Chuyến xe";
    document.body.appendChild(outside);
    // clean: the link is not intercepted
    outside.addEventListener("click", (event) => event.preventDefault(), { once: true });
    await user.click(outside);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await nudgeOnce(user);
    outside.addEventListener("click", (event) => event.preventDefault());
    await user.click(outside);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(E.discard.title)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: E.discard.keep }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: E.toolbar.undo })).toBeEnabled();
    outside.remove();
  });
});

describe("nudging (UX-02, UX-03, UX-09)", () => {
  it("the pad has visible text labels, and 'Sát cạnh' goes all the way to the obstacle", async () => {
    const user = userEvent.setup();
    renderEditor(ACTORS.dispatcher);
    await openEditor(user);
    await user.click(stoolButtons()[2]);
    const panel = screen.getByRole("region", { name: E.selection.title });
    expect(within(panel).getByRole("button", { name: N.toDoor })).toHaveTextContent(N.toDoor);
    await user.click(within(panel).getByRole("radio", { name: N.edge }));
    await user.click(within(panel).getByRole("button", { name: N.toDoor }));
    // z 1200 + 500 → wall at 1800: 100 mm left, taken in one click
    expect(within(panel).getByText("(1000, 0, 1300) mm")).toBeInTheDocument();
  });

  it("arrow keys nudge the selection (↑ = to the door) and Ctrl+Z undoes", async () => {
    const user = userEvent.setup();
    renderEditor(ACTORS.dispatcher);
    await openEditor(user);
    await user.click(stoolButtons()[0]);
    const panel = screen.getByRole("region", { name: E.selection.title });
    const before = within(panel).getByText(/mm$/).textContent;
    fireEvent.keyDown(window, { key: "ArrowUp" });
    await waitFor(() => expect(within(panel).getByText(/mm$/).textContent).not.toBe(before));
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    await waitFor(() => expect(within(panel).getByText(/mm$/).textContent).toBe(before));
  });

  it("arrow keys inside a text field do not move cartons", async () => {
    const user = userEvent.setup();
    renderEditor(ACTORS.dispatcher);
    await openEditor(user);
    await user.click(stoolButtons()[0]);
    const input = screen.getAllByRole("spinbutton")[0];
    const panel = screen.getByRole("region", { name: E.selection.title });
    const before = within(panel).getByText(/mm$/).textContent;
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(within(panel).getByText(/mm$/).textContent).toBe(before);
  });

  it("holding a nudge button repeats and the whole run is ONE undo step", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      renderEditor(ACTORS.dispatcher);
      await openEditor(user);
      await user.click(stoolButtons()[0]);
      const button = screen.getByRole("button", { name: N.toDoor });
      fireEvent.pointerDown(button, { button: 0 });
      await vi.advanceTimersByTimeAsync(400 + 80 * 3 + 10);
      fireEvent.pointerUp(button);
      const panel = screen.getByRole("region", { name: E.selection.title });
      const moved = within(panel).getByText(/mm$/).textContent;
      expect(moved).not.toContain("(0, 0, 0)");
      await user.click(screen.getByRole("button", { name: E.toolbar.undo }));
      expect(screen.getByRole("button", { name: E.save.save })).toBeDisabled();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("tabs, carton list and quantity (UX-05, UX-13)", () => {
  it("vehicle tabs show the load as 'x / max kg'", async () => {
    const user = userEvent.setup();
    renderEditor(ACTORS.dispatcher);
    await openEditor(user);
    const tabs = screen.getByRole("group", { name: UI_LABELS.loadPlan.detail.vehicleSwitcher });
    expect(within(tabs).getByText(/\/ [\d.,]+ kg/)).toBeInTheDocument();
  });

  it("a carton can be picked from the list without the 3D view", async () => {
    const user = userEvent.setup();
    renderEditor(ACTORS.dispatcher);
    await openEditor(user);
    await user.click(screen.getByRole("button", { name: E.cartons.toggle }));
    const list = screen.getByRole("region", { name: E.cartons.title });
    await user.click(within(list).getAllByRole("button", { name: /^Chọn kiện/ })[0]);
    expect(screen.getByRole("region", { name: E.selection.title })).toBeInTheDocument();
  });
});
