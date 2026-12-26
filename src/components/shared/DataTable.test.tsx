import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DataTable, getPaginationItems, type ColumnDef } from "./DataTable";

type Row = { id: string };
const columns: ColumnDef<Row>[] = [{ key: "id", header: "ID", cell: (row) => row.id }];

function renderServerTable(page: number, totalPages: number, totalElements = totalPages * 10) {
  const onPageChange = vi.fn();
  render(
    <DataTable
      data={totalElements === 0 ? [] : [{ id: `row-${page}` }]}
      columns={columns}
      rowKey={(row) => row.id}
      caption="Rows"
      serverPagination={{
        page,
        size: 10,
        totalElements,
        totalPages,
        hasNext: page + 1 < totalPages,
        hasPrevious: page > 0,
        onPageChange,
        onPageSizeChange: vi.fn(),
      }}
    />,
  );
  return onPageChange;
}

describe("DataTable pagination", () => {
  it("renders every page for small page counts", () => {
    expect(getPaginationItems(1, 0)).toEqual([0]);
    expect(getPaginationItems(5, 0)).toEqual([0, 1, 2, 3, 4]);
  });

  it("keeps first, middle and last page windows bounded", () => {
    expect(getPaginationItems(100, 0)).toEqual([0, 1, 2, 3, 4, "ellipsis-end", 99]);
    expect(getPaginationItems(100, 50)).toEqual([
      0,
      "ellipsis-start",
      49,
      50,
      51,
      "ellipsis-end",
      99,
    ]);
    expect(getPaginationItems(100, 99)).toEqual([0, "ellipsis-start", 95, 96, 97, 98, 99]);
    expect(getPaginationItems(10_000, 5_000)).toHaveLength(7);
  });

  it("changes server pages using zero-based page numbers", () => {
    const onPageChange = renderServerTable(50, 100);
    expect(screen.getAllByRole("button", { name: /^Trang / })).toHaveLength(5);

    fireEvent.click(screen.getByRole("button", { name: "Trang 52" }));
    expect(onPageChange).toHaveBeenCalledWith(51);
    fireEvent.click(screen.getByRole("button", { name: "Trước" }));
    expect(onPageChange).toHaveBeenCalledWith(49);
  });

  it("keeps client-side page changes working", () => {
    render(
      <DataTable
        data={Array.from({ length: 12 }, (_, index) => ({ id: `row-${index + 1}` }))}
        columns={columns}
        rowKey={(row) => row.id}
        pageSize={5}
      />,
    );

    expect(screen.getByText("row-1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Trang 2" }));
    expect(screen.queryByText("row-1")).not.toBeInTheDocument();
    expect(screen.getByText("row-6")).toBeInTheDocument();
  });

  it("renders a correct zero-results state", () => {
    renderServerTable(0, 0, 0);
    expect(screen.getByText("Không có dữ liệu")).toBeInTheDocument();
    expect(screen.getByText("Hiển thị 0 / 0")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Trang / })).not.toBeInTheDocument();
  });
});

describe("DataTable sticky column (BO-UX-10, BO-UX-38)", () => {
  it("pins a `sticky: 'right'` column to the right edge with an opaque background, header and cells", () => {
    render(
      <DataTable
        data={[{ id: "a" }]}
        columns={[
          ...columns,
          { key: "actions", header: "Thao tác", sticky: "right", cell: () => "x" },
        ]}
        rowKey={(row) => row.id}
      />,
    );
    const header = screen.getByRole("columnheader", { name: "Thao tác" });
    expect(header.className).toMatch(/sticky right-0/);
    expect(header.className).toContain("bg-bg-subtle");
    const cell = screen.getByText("x").closest("td");
    expect(cell?.className).toMatch(/sticky right-0/);
    expect(cell?.className).toContain("bg-bg-surface");
    expect(screen.getByRole("columnheader", { name: "ID" }).className).not.toContain("sticky");
  });

  it("the pinned cell follows its row's hover and selected background instead of staying white", () => {
    render(
      <DataTable
        data={[{ id: "a" }, { id: "b" }]}
        columns={[
          ...columns,
          { key: "actions", header: "Thao tác", sticky: "right", cell: (row) => `act-${row.id}` },
        ]}
        rowKey={(row) => row.id}
        selectable
        selectedKeys={new Set(["a"])}
        onSelectionChange={() => {}}
      />,
    );
    const selectedRow = screen.getByText("act-a").closest("tr");
    expect(selectedRow).toHaveAttribute("data-state", "selected");
    // The row names itself as the group the pinned cell reads its state from.
    expect(selectedRow?.className.split(" ")).toContain("group/row");
    const cell = screen.getByText("act-a").closest("td");
    const classes = cell?.className.split(" ") ?? [];
    // Same background as the row (`TableRow`: hover / selected / open menu → bg-subtle).
    expect(classes).toEqual(
      expect.arrayContaining([
        "bg-bg-surface",
        "group-hover/row:bg-bg-subtle",
        "group-data-[state=selected]/row:bg-bg-subtle",
        "group-has-aria-expanded/row:bg-bg-subtle",
      ]),
    );
  });
});

describe("DataTable rowHighlight (WF03)", () => {
  const rows: Row[] = [{ id: "a" }, { id: "b" }];
  const renderRows = (phase: (row: Row) => "on" | "fading" | undefined) =>
    render(
      <DataTable data={rows} columns={columns} rowKey={(row) => row.id} rowHighlight={phase} />,
    );
  const rowOf = (id: string) => screen.getByText(id).closest("tr");

  it("dòng đang nổi (on): gắn data-row-highlight và tô nền cảnh báo nhạt + vạch trái bằng token", () => {
    renderRows((row) => (row.id === "a" ? "on" : undefined));
    expect(rowOf("a")).toHaveAttribute("data-row-highlight", "on");
    expect(rowOf("a")?.className).toContain("bg-warning/10");
    expect(rowOf("a")?.className).toContain("inset_3px_0_0_var(--warning)");
    expect(rowOf("b")).not.toHaveAttribute("data-row-highlight");
    expect(rowOf("b")?.className).not.toContain("bg-warning/10");
  });

  it("đang mờ (fading): bỏ tông, có transition 1 giây (và tắt khi reduced motion)", () => {
    renderRows((row) => (row.id === "a" ? "fading" : undefined));
    expect(rowOf("a")).toHaveAttribute("data-row-highlight", "fading");
    expect(rowOf("a")?.className).not.toContain("bg-warning/10");
    expect(rowOf("a")?.className).toContain("duration-1000");
    expect(rowOf("a")?.className).toContain("motion-reduce:transition-none");
  });
});

describe("DataTable page size choice", () => {
  const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `r${i}` }));

  it("rows that fit the smallest page: caption only, no 'Dòng/trang'", () => {
    render(<DataTable data={rows(1)} columns={columns} rowKey={(r) => r.id} caption="Lịch sử" />);
    expect(screen.getByText("Lịch sử")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Dòng mỗi trang" })).not.toBeInTheDocument();
  });

  it("a caller's own page size outside the choices still shows its value", () => {
    render(
      <DataTable
        data={rows(12)}
        columns={columns}
        rowKey={(r) => r.id}
        caption="x"
        pageSize={12}
      />,
    );
    expect(screen.getByRole("combobox", { name: "Dòng mỗi trang" })).toHaveTextContent("12");
  });
});

describe("DataTable allRows", () => {
  const rows = (count: number) => Array.from({ length: count }, (_, i) => ({ id: `row-${i + 1}` }));
  const scrollArea = () => screen.getByRole("table").parentElement as HTMLElement;

  it("a document shows every line at once: no pages, no page size, no scrolling inside the frame", () => {
    const { rerender } = render(
      <DataTable data={rows(14)} columns={columns} rowKey={(row) => row.id} label="Dòng" allRows />,
    );
    expect(screen.getAllByRole("cell")).toHaveLength(14);
    expect(scrollArea()).not.toHaveClass("overflow-y-auto");
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Trang/ })).not.toBeInTheDocument();
    // A line added later is on the page too, not on a second one
    rerender(
      <DataTable data={rows(15)} columns={columns} rowKey={(row) => row.id} label="Dòng" allRows />,
    );
    expect(screen.getByText("row-15")).toBeInTheDocument();
  });

  it("without it a long table still pages and scrolls inside its frame", () => {
    render(
      <DataTable
        data={rows(14)}
        columns={columns}
        rowKey={(row) => row.id}
        label="Dòng"
        pageSize={20}
      />,
    );
    expect(scrollArea()).toHaveClass("overflow-y-auto");
  });
});

describe("DataTable totals", () => {
  type Money = { id: string; amount: number };
  const moneyColumns: ColumnDef<Money>[] = [
    { key: "id", header: "Đợt", cell: (row) => row.id },
    { key: "amount", header: "Số tiền", align: "right", cell: (row) => row.amount },
  ];
  const renderMoney = (data: Money[]) =>
    render(
      <DataTable
        data={data}
        columns={moneyColumns}
        rowKey={(row) => row.id}
        label="Tiền"
        totals={{ id: "Cộng", amount: 30 }}
        emptyState={<p>Chưa có gì</p>}
      />,
    );

  it("closes the table with one row under the matching columns, named by its first cell", () => {
    renderMoney([
      { id: "a", amount: 10 },
      { id: "b", amount: 20 },
    ]);
    const name = screen.getByRole("rowheader", { name: "Cộng" });
    expect(name.closest("tfoot")).not.toBeNull();
    expect(name.closest("tr")).toHaveTextContent(/^Cộng30$/);
  });

  it("an empty table has nothing to add up", () => {
    renderMoney([]);
    expect(screen.getByText("Chưa có gì")).toBeInTheDocument();
    expect(screen.queryByText("Cộng")).not.toBeInTheDocument();
  });
});
