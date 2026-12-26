import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";

import { UI_LABELS } from "@/constants";
import { SETTINGS_LABELS as L } from "@/constants/labels-settings";
import { SETTINGS_TABLE } from "@/constants/settings-table";

import { SettingsTable } from "./SettingsTable";
import { renderScreen } from "@/test/api-screen";

const rows = [
  { id: "1", name: "Ly giấy", amount: 100 },
  { id: "2", name: "Hộp giấy", amount: 20 },
];
const columns = [
  { key: "name", header: "Sản phẩm", cell: (r: (typeof rows)[number]) => r.name },
  ...["a", "b", "c", "d", "e"].map((key, i) => ({
    key,
    header: `Cột ${i + 2}`,
    cell: (r: (typeof rows)[number]) => r.amount,
  })),
];
afterEach(() => localStorage.clear());
it("lọc trên URL giữ header khi rỗng; chip bỏ riêng tìm kiếm trả lại dữ liệu", async () => {
  const user = userEvent.setup();
  renderScreen(
    <SettingsTable
      rows={rows}
      columns={columns}
      rowKey={(r) => r.id}
      caption="Bảng phí"
      pageKey="tablePage"
    />,
    "SALES_STAFF",
    "?tablePageSearch=khongkhop",
  );
  expect(screen.getByRole("columnheader", { name: /Sản phẩm/ })).toBeInTheDocument();
  expect(screen.getByText(L.noResults)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: L.reset }));
  expect(await screen.findByText("Ly giấy")).toBeInTheDocument();
});
it("vài dòng thì không có ô tìm; từ mười dòng mới có", () => {
  const table = (count: number) => (
    <SettingsTable
      rows={Array.from({ length: count }, (_, i) => ({ id: `${i}`, name: `Loại ${i}`, amount: i }))}
      columns={columns}
      rowKey={(r) => r.id}
      caption="Bảng phí"
      pageKey="tablePage"
    />
  );
  const short = renderScreen(table(9), "SALES_STAFF");
  expect(screen.queryByPlaceholderText(L.searchInTable)).not.toBeInTheDocument();
  short.unmount();
  renderScreen(table(10), "SALES_STAFF");
  expect(screen.getByPlaceholderText(L.searchInTable)).toBeInTheDocument();
});
it("bỏ khoá cột cũ không hợp lệ; ẩn cột và khôi phục từ chip", async () => {
  localStorage.setItem(
    SETTINGS_TABLE.storageKey("tablePage"),
    JSON.stringify({ pageSize: 10, columns: ["removed-column"] }),
  );
  const user = userEvent.setup();
  renderScreen(
    <SettingsTable
      rows={rows}
      columns={columns}
      rowKey={(r) => r.id}
      caption="Bảng phí"
      pageKey="tablePage"
    />,
    "SALES_STAFF",
  );
  expect(screen.getByRole("columnheader", { name: /Cột 6/ })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: UI_LABELS.listToolbar.columns }));
  await user.click(within(screen.getByRole("dialog")).getByText("Cột 6"));
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("columnheader", { name: /Cột 6/ })).not.toBeInTheDocument();
  expect(screen.getByRole("columnheader", { name: /Sản phẩm/ })).toBeInTheDocument();
});
