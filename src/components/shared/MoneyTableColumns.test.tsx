import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DataTable } from "./DataTable";
import { moneyTableColumns } from "./MoneyTableColumns";

import type { ColumnDef } from "./DataTable";

type Row = { id: string; code: string; name: string; amount: number; on: string; status: string };

const COLUMNS: ColumnDef<Row>[] = [
  { key: "code", header: "Mã", cell: (row) => row.code },
  { key: "name", header: "Khách hàng", cell: (row) => row.name },
  { key: "amount", header: "Số tiền", align: "right", cell: (row) => row.amount },
  { key: "on", header: "Ngày", cell: (row) => row.on },
  { key: "status", header: "Trạng thái", cell: (row) => row.status },
  { key: "actions", header: "Thao tác", cell: () => <button type="button">⋯</button> },
];

const ROW: Row = {
  id: "r-1",
  code: "PT-0001",
  name: "Công ty Bao Bì An Phát có tên rất dài",
  amount: 1_000_000,
  on: "01/12/2026",
  status: "Đã ghi",
};

describe("moneyTableColumns (K1 presets)", () => {
  const columns = moneyTableColumns(COLUMNS, { code: "code", on: "date" });
  const byKey = (key: string) => columns.find((column) => column.key === key)!;

  it("gives each kind its preset: money right with tabular numerals, code / date / status never wrap", () => {
    expect(byKey("amount").align).toBe("right");
    expect(byKey("amount").className).toMatch(/tabular-nums/);
    for (const key of ["code", "on", "status", "amount"])
      expect(byKey(key).className).toMatch(/whitespace-nowrap/);
    expect(byKey("on").className).toMatch(/tabular-nums/);
    for (const column of columns) expect(column.headerClassName).toMatch(/whitespace-nowrap/);
  });

  it("pins the first column left and the actions column right; the others are not pinned", () => {
    expect(byKey("code").sticky).toBe("left");
    expect(byKey("actions").sticky).toBe("right");
    expect(byKey("name").sticky).toBeUndefined();
    expect(byKey("amount").sticky).toBeUndefined();
  });

  it("keeps a name on one line, cut with an ellipsis; other cells are left as they are", () => {
    render(<DataTable columns={columns} data={[ROW]} rowKey={(row) => row.id} />);
    const name = screen.getByText(ROW.name);
    expect(name.className).toMatch(/truncate/);
    expect(name.className).toMatch(/max-w-56/);
    const row = screen.getAllByRole("row")[1]!;
    expect(within(row).getByText("PT-0001").className).not.toMatch(/truncate/);
    expect(within(row).getByText("PT-0001").closest("td")?.className).toMatch(/sticky/);
  });
});
