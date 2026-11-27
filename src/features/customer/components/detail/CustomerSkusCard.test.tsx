import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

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

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
afterEach(() => vi.restoreAllMocks());

function setup(
  rows: unknown[],
  perms: { canRead?: boolean; canBlock?: boolean; canApprove?: boolean } = {},
) {
  const get = vi.spyOn(api, "get").mockResolvedValue({ data: rows });
  const post = vi.spyOn(api, "post").mockResolvedValue({ data: null });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <CustomerSkusCard
        customerId={CUSTOMER}
        canRead={perms.canRead ?? true}
        canBlock={perms.canBlock ?? false}
        canApprove={perms.canApprove ?? false}
      />
    </QueryClientProvider>,
  );
  return { get, post };
}

describe("CustomerSkusCard — SKU riêng của khách (BE GET /customer-skus)", () => {
  it("không có product-variants:READ → không hiện, không gọi API", () => {
    const { get } = setup([sku()], { canRead: false });
    expect(screen.queryByText("SKU riêng của khách")).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it("liệt kê SKU (link sản phẩm), tên, quy cách gốc; chỉ xem thì không có nút", async () => {
    const { get } = setup([sku()]);
    const link = await screen.findByRole("link", { name: "LY12OZ-C1-01" });
    expect(link).toHaveAttribute("href", "/admin/products/p-1");
    expect(screen.getByText("Từ quy cách LY12OZ-TRANG")).toBeInTheDocument();
    // BE #490: SKU riêng đóng theo thùng của quy cách gốc — không có quy cách thùng riêng
    expect(
      screen.getByText("Đóng theo thùng của quy cách gốc: 1.000 cái/thùng"),
    ).toBeInTheDocument();
    // Mục không còn thu gọn / mở — chỉ xem thì không có nút nào (không có nút chuyển trạng thái SKU).
    expect(screen.queryAllByRole("button")).toEqual([]);
    const params = get.mock.calls[0]?.[1]?.params as URLSearchParams;
    expect(get.mock.calls[0]?.[0]).toBe("/customer-skus");
    expect(params.get("customerId")).toBe(CUSTOMER);
  });

  it("quy cách gốc chưa có thùng (unitsPerCarton null) → nói rõ", async () => {
    setup([sku({ unitsPerCarton: null })]);
    expect(
      await screen.findByText("Đóng theo thùng của quy cách gốc — quy cách gốc chưa khai thùng"),
    ).toBeInTheDocument();
  });

  it("chưa có SKU riêng → câu giải thích sinh khi thiết kế được duyệt", async () => {
    setup([]);
    expect(await screen.findByText(/sinh tự động khi thiết kế/)).toBeInTheDocument();
  });

  it("nút theo trạng thái + quyền; tạm chặn hỏi xác nhận rồi POST /customer-skus/{id}/blocking; kích hoạt POST thẳng", async () => {
    const user = userEvent.setup();
    const { post } = setup([sku(), sku({ id: "v-2", sku: "LY12OZ-C1-02", status: "BLOCKED" })], {
      canBlock: true,
      canApprove: true,
    });
    const rows = await screen.findAllByRole("listitem");
    expect(
      within(rows[0] as HTMLElement).getByRole("button", { name: "Tạm chặn" }),
    ).toBeInTheDocument();
    expect(
      within(rows[1] as HTMLElement).getByRole("button", { name: "Kích hoạt" }),
    ).toBeInTheDocument();

    await user.click(within(rows[1] as HTMLElement).getByRole("button", { name: "Kích hoạt" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/customer-skus/v-2/activation"));

    await user.click(within(rows[0] as HTMLElement).getByRole("button", { name: "Tạm chặn" }));
    const dialog = await screen.findByRole("dialog", { name: /Tạm chặn SKU LY12OZ-C1-01/ });
    await user.click(within(dialog).getByRole("button", { name: "Tạm chặn" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/customer-skus/v-1/blocking"));
  });

  it("409 INVALID_CUSTOMER_SKU_TRANSITION → câu tiếng Việt, tải lại danh sách", async () => {
    const user = userEvent.setup();
    const { get, post } = setup([sku({ status: "BLOCKED" })], { canApprove: true });
    post.mockRejectedValue(new ApiError(409, "INVALID_CUSTOMER_SKU_TRANSITION", "x"));
    await user.click(await screen.findByRole("button", { name: "Kích hoạt" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/quy cách gốc đang hoạt động/);
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(1));
  });

  it("404 CUSTOMER_SKU_NOT_FOUND → câu tiếng Việt", async () => {
    const user = userEvent.setup();
    const { post } = setup([sku({ status: "BLOCKED" })], { canApprove: true });
    post.mockRejectedValue(new ApiError(404, "CUSTOMER_SKU_NOT_FOUND", "x"));
    await user.click(await screen.findByRole("button", { name: "Kích hoạt" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Không tìm thấy SKU riêng này");
  });

  it("BE trả `id` (không có `variantId`, BE #491) → vẫn liệt kê SKU", async () => {
    const { variantId, ...rest } = sku();
    setup([{ ...rest, id: variantId }]);
    expect(await screen.findByRole("link", { name: "LY12OZ-C1-01" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("lỗi tải → câu lỗi kèm nút Thử lại, bấm thì tải lại", async () => {
    const user = userEvent.setup();
    const get = vi.spyOn(api, "get").mockRejectedValueOnce(new Error("boom"));
    get.mockResolvedValueOnce({ data: [sku()] });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <CustomerSkusCard customerId={CUSTOMER} canRead canBlock={false} canApprove={false} />
      </QueryClientProvider>,
    );
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Không tải được SKU riêng của khách.");
    await user.click(within(alert).getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("link", { name: "LY12OZ-C1-01" })).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(2);
  });
});
