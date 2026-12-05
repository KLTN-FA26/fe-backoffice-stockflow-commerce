/**
 * Owner decision 2026-12-06: the warehouse Sales choose on the quote carries to the order, so "Kho dự kiến xuất" shows a
 * 1–3 word hint per warehouse for the form's current lines (BE `POST /quotes/warehouse-availability`). No complete line
 * → no request; any error → no hint, the form keeps working; the list keeps its order and nothing is picked.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api/error";

import { SKU } from "../__fixtures__/quote-ds02";
import { WAREHOUSE_ID } from "../__fixtures__/quote-freight";
import { pickProject } from "./project-picker";
import { renderCreate } from "./quote-delivery-plan.test-support";

import type { PermissionCode } from "@/lib/auth";

const PATH = "/quotes/warehouse-availability";
const HN_ID = "b0000000-0000-4000-8000-000000000002";

const option = (patch: Record<string, unknown>) => ({
  warehouseId: WAREHOUSE_ID,
  warehouseCode: "HCM",
  warehouseName: "Kho Hồ Chí Minh",
  holdsEveryLine: false,
  availableCartons: 40,
  lines: [{ sku: SKU, cartons: 60, availableCartons: 40 }],
  exceedsProjected: true,
  exceedsIfAllApproved: true,
  ...patch,
});

/** The create form with the hint endpoint answered by `answer` (a thrown error = the BE refused). */
function renderWithHints(answer: () => unknown, extra: readonly PermissionCode[] = []) {
  const api = renderCreate(extra);
  const base = api.post.getMockImplementation();
  api.post.mockImplementation(async (url, body, config) => {
    if (url === PATH) return { data: answer() };
    if (!base) throw new Error("no base mock");
    return base(url, body, config);
  });
  return api;
}

const hintCalls = (api: ReturnType<typeof renderCreate>) =>
  api.post.mock.calls.filter(([url]) => url === PATH);

async function openWarehouses() {
  const user = userEvent.setup();
  await user.click(screen.getByRole("combobox", { name: "Kho dự kiến xuất" }));
  return screen.findByRole("option", { name: /Kho Hồ Chí Minh/ });
}

describe("Kho dự kiến xuất — gợi ý theo dòng hàng (quyết định 2026-12-06)", () => {
  it("dòng đủ SKU + số thùng → hỏi BE một lần, mỗi kho một gợi ý ngắn; không chọn sẵn kho", async () => {
    const api = renderWithHints(() => ({ warehouses: [option({})] }));
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    await pickProject(user);
    await user.type(screen.getByLabelText(/Số thùng/), "60");
    await waitFor(() => expect(hintCalls(api)).toHaveLength(1));
    expect(hintCalls(api)[0]?.[1]).toEqual({ lines: [{ sku: SKU, cartons: 60 }] });
    const hcm = await openWarehouses();
    await waitFor(() => expect(hcm).toHaveTextContent("Có 40/60 thùng · Thiếu chỗ"));
    expect(screen.getByRole("combobox", { name: "Kho dự kiến xuất" })).toHaveValue("");
  });

  it("kho đủ hàng và đủ chỗ → 'Đủ hàng · Đủ chỗ'; kho không có trong danh sách chọn thì bỏ qua", async () => {
    renderWithHints(() => ({
      warehouses: [
        option({ warehouseId: HN_ID, warehouseName: "Kho Hà Nội" }),
        option({
          holdsEveryLine: true,
          availableCartons: 60,
          lines: [{ sku: SKU, cartons: 60, availableCartons: 60 }],
          exceedsProjected: false,
        }),
      ],
    }));
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    await pickProject(user);
    await user.type(screen.getByLabelText(/Số thùng/), "60");
    const hcm = await openWarehouses();
    await waitFor(() => expect(hcm).toHaveTextContent("Đủ hàng · Đủ chỗ"));
    expect(screen.queryByRole("option", { name: /Kho Hà Nội/ })).toBeNull();
  });

  it("chưa có dòng đủ số thùng → không hỏi BE, không có gợi ý", async () => {
    const api = renderWithHints(() => ({ warehouses: [option({})] }));
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    await pickProject(user);
    const hcm = await openWarehouses();
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(hintCalls(api)).toHaveLength(0);
    expect(hcm).not.toHaveTextContent(/thùng|chỗ|Đủ hàng/);
  });

  it("BE từ chối (403) → không có gợi ý, vẫn chọn kho được", async () => {
    const api = renderWithHints(() => {
      throw new ApiError(403, "FORBIDDEN", "Access denied");
    });
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    await pickProject(user);
    await user.type(screen.getByLabelText(/Số thùng/), "60");
    await waitFor(() => expect(hintCalls(api)).toHaveLength(1));
    const hcm = await openWarehouses();
    expect(hcm).not.toHaveTextContent(/thùng|chỗ|Đủ hàng/);
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(hcm);
    expect(screen.getByRole("combobox", { name: "Kho dự kiến xuất" })).toHaveValue(
      "Kho Hồ Chí Minh",
    );
  });
});
