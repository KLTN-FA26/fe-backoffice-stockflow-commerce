import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { pickProject } from "./project-picker";
import { renderCreate, saves, lastSave } from "./quote-delivery-plan.test-support";

describe("Số thùng từng đợt (VC-10, 14 BR-33 sửa 2026-12-01)", () => {
  it("3 đợt, 7 thùng → chia đều 3 · 2 · 2; sửa ô lệch tổng → báo ngay và chặn lưu; 'Chia đều' trả lại", async () => {
    const api = renderCreate();
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    await pickProject(user);
    await user.type(screen.getByLabelText(/Số thùng/), "7");
    // F3: a line needs its carton price before it saves.
    await user.type(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" }), "1200000");
    const batches = screen.getByLabelText(/^Số đợt giao dự kiến/);
    await user.clear(batches);
    await user.type(batches, "3");
    const grid = await screen.findByRole("table", { name: "Số thùng từng đợt" });
    const cell = (n: number) => within(grid).getByLabelText(`Số thùng dòng 1, đợt ${n}`);
    expect(cell(1)).toHaveValue("3");
    expect(cell(2)).toHaveValue("2");
    expect(cell(3)).toHaveValue("2");
    await user.clear(cell(1));
    await user.type(cell(1), "5");
    expect(
      within(grid).getByText("Tổng thùng các đợt là 9, không bằng 7 thùng của dòng"),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    expect(saves(api)).toHaveLength(0);
    await user.click(within(grid).getByRole("button", { name: "Chia đều dòng 1" }));
    expect(cell(1)).toHaveValue("3");
    await user.clear(cell(1));
    await user.type(cell(1), "4");
    await user.clear(cell(3));
    await user.type(cell(3), "1");
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await waitFor(() => expect(saves(api)).toHaveLength(1));
    expect(lastSave(api).plannedDeliveryBatches).toBe(3);
    expect(lastSave(api).lines[0]?.batchCartons).toEqual([4, 2, 1]);
  });

  it("đợt không có thùng nào (2 thùng / 3 đợt) → nêu đợt trống", async () => {
    renderCreate();
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    await pickProject(user);
    await user.type(screen.getByLabelText(/Số thùng/), "2");
    // F3: a line needs its carton price before it saves.
    await user.type(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" }), "1200000");
    const batches = screen.getByLabelText(/^Số đợt giao dự kiến/);
    await user.clear(batches);
    await user.type(batches, "3");
    expect(
      await screen.findByText(
        "Đợt 3 không có thùng nào — giảm số đợt hoặc chuyển thùng sang đợt đó",
      ),
    ).toBeVisible();
  });
});
