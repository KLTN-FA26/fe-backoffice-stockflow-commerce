import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderScreen } from "@/test/api-screen";

import { CustomerSkusCard } from "./CustomerSkusCard";

const CUSTOMER = "11111111-1111-4111-8111-111111111111";
const sku = (over: Record<string, unknown> = {}) => ({
  id: "v-1",
  productId: "p-1",
  sku: "LY12OZ-C1-01",
  name: "Ly 12oz in logo Cà Phê A",
  ownerCustomerId: CUSTOMER,
  designSnapshotId: "d-1",
  sourceVariantId: "src-1",
  sourceSku: "LY12OZ-TRANG",
  status: "ACTIVE",
  unitsPerCarton: 1000,
  ...over,
});

afterEach(() => vi.restoreAllMocks());

interface Rights {
  canRead?: boolean;
  canBlock?: boolean;
  canApprove?: boolean;
}

function renderCard({ canRead = true, canBlock = false, canApprove = false }: Rights = {}) {
  const granted = new Set<string>([
    ...(canRead ? ["product-variants:READ"] : []),
    ...(canBlock ? ["product-variants:UPDATE"] : []),
    ...(canApprove ? ["product-variants:APPROVE"] : []),
  ]);
  renderScreen(
    <CustomerSkusCard customerId={CUSTOMER} can={(code) => granted.has(code)} />,
    "SALES_MANAGER",
  );
}

function setup(rows: unknown[], rights?: Rights) {
  const get = vi.spyOn(api, "get").mockResolvedValue({ data: rows });
  const post = vi.spyOn(api, "post").mockResolvedValue({ data: null });
  renderCard(rights);
  return { get, post };
}

/** Mở menu "⋯" của một SKU rồi chọn việc. */
async function choose(user: ReturnType<typeof userEvent.setup>, code: string, action: string) {
  await user.click(await screen.findByRole("button", { name: `Thao tác với SKU ${code}` }));
  await user.click(await screen.findByRole("button", { name: action }));
}

describe("CustomerSkusCard — SKU riêng của khách (BE GET /customer-skus)", () => {
  it("không có product-variants:READ → không hiện, không gọi API", () => {
    const { get } = setup([sku()], { canRead: false });
    expect(screen.queryByText("SKU riêng của khách")).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it("bảng SKU: mã (link trang SKU) và tên, quy cách gốc, số cái mỗi thùng; chỉ xem thì không có cột Thao tác", async () => {
    const { get } = setup([sku()]);
    const link = await screen.findByRole("link", { name: "LY12OZ-C1-01" });
    expect(link).toHaveAttribute("href", "/admin/customer-skus/v-1");
    const row = link.closest("tr") as HTMLElement;
    expect(within(row).getByText("Ly 12oz in logo Cà Phê A")).toBeInTheDocument();
    expect(within(row).getByText("LY12OZ-TRANG")).toBeInTheDocument();
    // BE #490: SKU riêng đóng theo thùng của quy cách gốc — không có quy cách thùng riêng
    expect(within(row).getByText("1.000")).toBeInTheDocument();
    expect(within(row).queryByRole("button")).toBeNull();
    expect(screen.queryByRole("columnheader", { name: "Thao tác" })).toBeNull();
    const params = get.mock.calls[0]?.[1]?.params as URLSearchParams;
    expect(get.mock.calls[0]?.[0]).toBe("/customer-skus");
    expect(params.get("customerId")).toBe(CUSTOMER);
  });

  it("quy cách gốc chưa có thùng (unitsPerCarton null) → nói rõ", async () => {
    setup([sku({ unitsPerCarton: null })]);
    expect(await screen.findByText("Chưa khai thùng")).toBeInTheDocument();
  });

  it("chưa có SKU riêng → một câu nói khi nào có, không vẽ bảng trống", async () => {
    setup([]);
    expect(await screen.findByText(/có khi thiết kế của khách được duyệt/)).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("lọc ở cột SKU theo mã hoặc tên, không gọi lại API; không khớp thì bảng còn để bỏ lọc", async () => {
    const user = userEvent.setup();
    const { get } = setup([sku(), sku({ id: "v-2", sku: "TUI-A5-01", name: "Túi kraft A5" })]);
    await screen.findByRole("link", { name: "TUI-A5-01" });
    await user.click(screen.getByRole("button", { name: "Lọc SKU" }));
    await user.type(screen.getByPlaceholderText("Tìm SKU hoặc tên…"), "tui kraft");
    await waitFor(() => expect(screen.queryByRole("link", { name: "LY12OZ-C1-01" })).toBeNull());
    expect(screen.getByRole("link", { name: "TUI-A5-01" })).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText("Tìm SKU hoặc tên…"), " zzz");
    expect(await screen.findByText("Không có SKU khớp bộ lọc.")).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("việc theo trạng thái + quyền; tạm chặn hỏi xác nhận rồi POST /customer-skus/{id}/blocking; kích hoạt POST thẳng", async () => {
    const user = userEvent.setup();
    const { post } = setup([sku(), sku({ id: "v-2", sku: "LY12OZ-C1-02", status: "BLOCKED" })], {
      canBlock: true,
      canApprove: true,
    });
    await user.click(await screen.findByRole("button", { name: "Thao tác với SKU LY12OZ-C1-02" }));
    expect(screen.queryByRole("button", { name: "Tạm chặn" })).toBeNull();
    await user.click(await screen.findByRole("button", { name: "Kích hoạt lại" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/customer-skus/v-2/activation"));

    await choose(user, "LY12OZ-C1-01", "Tạm chặn");
    const dialog = await screen.findByRole("dialog", { name: /Tạm chặn SKU LY12OZ-C1-01/ });
    await user.click(within(dialog).getByRole("button", { name: "Tạm chặn" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/customer-skus/v-1/blocking"));
  });

  it("409 INVALID_CUSTOMER_SKU_TRANSITION → câu tiếng Việt, tải lại danh sách", async () => {
    const user = userEvent.setup();
    const { get, post } = setup([sku({ status: "BLOCKED" })], { canApprove: true });
    post.mockRejectedValue(new ApiError(409, "INVALID_CUSTOMER_SKU_TRANSITION", "x"));
    await choose(user, "LY12OZ-C1-01", "Kích hoạt lại");
    expect(await screen.findByRole("alert")).toHaveTextContent(/quy cách gốc đang hoạt động/);
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(1));
  });

  it("404 CUSTOMER_SKU_NOT_FOUND → câu tiếng Việt", async () => {
    const user = userEvent.setup();
    const { post } = setup([sku({ status: "BLOCKED" })], { canApprove: true });
    post.mockRejectedValue(new ApiError(404, "CUSTOMER_SKU_NOT_FOUND", "x"));
    await choose(user, "LY12OZ-C1-01", "Kích hoạt lại");
    expect(await screen.findByRole("alert")).toHaveTextContent("Không tìm thấy SKU riêng này");
  });

  it("lỗi tải → câu lỗi kèm nút Thử lại, bấm thì tải lại", async () => {
    const user = userEvent.setup();
    const get = vi.spyOn(api, "get").mockRejectedValueOnce(new Error("boom"));
    get.mockResolvedValueOnce({ data: [sku()] });
    renderCard();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Không tải được SKU riêng của khách.");
    await user.click(within(alert).getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("link", { name: "LY12OZ-C1-01" })).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(2);
  });
});
