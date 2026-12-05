import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { UI_LABELS, WAREHOUSE_COLUMNS } from "@/constants";

import { buildWarehouseColumns } from "./columns";

import type { Warehouse } from "@/features/warehouse-map/types";

const warehouse = (id: string, prefix: string, name: string): Warehouse => ({
  id,
  prefix,
  name,
  address: "12 Đường Demo",
  mapUnit: "M",
  mapWidth: 60,
  mapHeight: 40,
  status: "ACTIVE",
  version: 0,
});

const nameCell = (row: Warehouse) => {
  const columns = buildWarehouseColumns({
    canOpenMap: true,
    isAssigned: (prefix) => prefix === "BD",
  });
  const column = columns.find((c) => c.key === WAREHOUSE_COLUMNS.NAME);
  return render(<>{column?.cell?.(row)}</>);
};

describe("danh mục kho đánh dấu kho không được gán (spec §5.3)", () => {
  it("kho không được gán → nhãn Không được gán cạnh tên kho", () => {
    nameCell(warehouse("wh-hcm", "HCM", "Kho Hồ Chí Minh"));
    expect(screen.getByText("Kho Hồ Chí Minh")).toBeInTheDocument();
    expect(screen.getByText("Không được gán")).toBeInTheDocument();
  });

  it("kho được gán → không có nhãn", () => {
    nameCell(warehouse("wh-bd", "BD", "Kho Bình Dương"));
    expect(screen.queryByText("Không được gán")).not.toBeInTheDocument();
  });

  it("nút mở bản đồ vẫn có cho kho không được gán (bản đồ không giới hạn theo kho được gán — 06)", async () => {
    const user = userEvent.setup();
    const columns = buildWarehouseColumns({ canOpenMap: true, isAssigned: () => false });
    const actions = columns.find((c) => c.key === WAREHOUSE_COLUMNS.ACTIONS);
    render(<>{actions?.cell?.(warehouse("wh-hcm", "HCM", "Kho Hồ Chí Minh"))}</>);
    await user.click(screen.getByRole("button", { name: "Thao tác — HCM" }));
    expect(await screen.findByRole("link", { name: "Mở bản đồ" })).toHaveAttribute(
      "href",
      "/admin/warehouse-map/HCM",
    );
  });
});

describe("gộp địa chỉ kho 05/12: kho chưa có toạ độ", () => {
  const L = UI_LABELS.warehouseMap;
  const pinned = {
    ...warehouse("wh-bd", "BD", "Kho Bình Dương"),
    latitude: 10.9,
    longitude: 106.7,
  };
  const addressCell = (row: Warehouse) => {
    const column = buildWarehouseColumns({ canOpenMap: true }).find(
      (c) => c.key === WAREHOUSE_COLUMNS.ADDRESS,
    );
    return render(<>{column?.cell?.(row)}</>);
  };

  it("chưa có toạ độ → ghi 'Chưa có toạ độ' dưới địa chỉ; có toạ độ → không", () => {
    addressCell(warehouse("wh-hcm", "HCM", "Kho Hồ Chí Minh"));
    expect(screen.getByText(L.noPoint)).toBeInTheDocument();
    addressCell(pinned);
    expect(screen.getAllByText(L.noPoint)).toHaveLength(1);
  });

  it("'Đặt địa chỉ' chỉ khi có quyền (onSetAddress) và kho chưa có toạ độ", async () => {
    const user = userEvent.setup();
    const onSetAddress = vi.fn();
    const actionsOf = (canOpenMap: boolean, set?: (row: Warehouse) => void) =>
      buildWarehouseColumns({ canOpenMap, onSetAddress: set }).find(
        (c) => c.key === WAREHOUSE_COLUMNS.ACTIONS,
      );
    const empty = warehouse("wh-hcm", "HCM", "Kho Hồ Chí Minh");
    // Không mở được bản đồ nhưng là Admin → vẫn có cột thao tác, chỉ có "Đặt địa chỉ"
    const { unmount } = render(<>{actionsOf(false, onSetAddress)?.cell?.(empty)}</>);
    await user.click(screen.getByRole("button", { name: "Thao tác — HCM" }));
    await user.click(await screen.findByRole("button", { name: L.setAddress }));
    expect(onSetAddress).toHaveBeenCalledWith(empty);
    unmount();
    render(<>{actionsOf(true, onSetAddress)?.cell?.(pinned)}</>);
    await user.click(screen.getByRole("button", { name: "Thao tác — BD" }));
    expect(await screen.findByRole("link", { name: L.openMap })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.setAddress })).toBeNull();
    // Không quyền đặt địa chỉ và không mở bản đồ → không có cột thao tác
    expect(actionsOf(false)).toBeUndefined();
  });
});
