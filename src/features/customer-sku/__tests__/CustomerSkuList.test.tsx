/** Danh sách SKU khách (docs 01 §4.8, chốt lại 2026-12-28; BE `GET /customer-skus/listing`). */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent, { PointerEventsCheckLevel } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { STORAGE_KEYS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { installApi, renderApp } from "@/features/product/product-test-utils";

import { CustomerSkuList } from "../components/list/CustomerSkuList";
import { CUSTOMER_ID, OTHER_ID, PRODUCT_ID, ROLES, skuItem, skuPage } from "./fixtures";

const push = vi.fn();
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ push }),
}));

const ROWS = [
  skuItem(),
  skuItem({ id: OTHER_ID, sku: "LY-12OZ-TSM", name: "Ly trà sữa Mây", status: "BLOCKED" }),
];

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
  localStorage.clear();
});

function setup({
  items = ROWS as unknown[],
  role = "salesManager" as keyof typeof ROLES,
  searchParams = "",
  failing = false,
} = {}) {
  const calls: URLSearchParams[] = [];
  const spies = installApi({
    permissions: ROLES[role],
    get: (url, config) => {
      if (url !== "/customer-skus/listing") return undefined;
      calls.push((config as { params: URLSearchParams }).params);
      if (failing) throw new ApiError(500, "INTERNAL_ERROR", "x");
      return skuPage(items);
    },
    post: () => null,
  });
  renderApp(<CustomerSkuList />, { searchParams });
  const user = userEvent.setup({ pointerEventsCheck: PointerEventsCheckLevel.Never });
  const last = () => Object.fromEntries(calls.at(-1) ?? new URLSearchParams());
  return { user, calls, last, ...spies };
}

const rowOf = async (code: string) =>
  (await screen.findByRole("link", { name: code })).closest("tr") as HTMLElement;

describe("CustomerSkuList — dòng", () => {
  it("SKU mở trang của nó, khách, sản phẩm và quy cách gốc mở trang tương ứng; ngày theo giờ Việt Nam", async () => {
    setup();
    const row = within(await rowOf("LY-12OZ-XANH"));
    expect(row.getByRole("link", { name: "LY-12OZ-XANH" })).toHaveAttribute(
      "href",
      `/admin/customer-skus/${skuItem().id}`,
    );
    expect(row.getByRole("link", { name: "Ly giấy 2 lớp" })).toBeInTheDocument();
    expect(row.getByRole("link", { name: "LY-12OZ" })).toBeInTheDocument();
    expect(row.getByText("Khách hàng demo")).toBeInTheDocument();
    // 18:30Z ngày 20 là 01:30 ngày 21 ở Việt Nam
    expect(row.getByText("21/12/2026")).toBeInTheDocument();
  });

  it("không có nút tạo mới; Điều phối thấy khách, sản phẩm, quy cách gốc là chữ và không có lọc khách", async () => {
    setup({ role: "coordinator" });
    const row = within(await rowOf("LY-12OZ-XANH"));
    expect(row.getByText("Khách hàng demo")).toBeInTheDocument();
    expect(row.getAllByRole("link").map((link) => link.textContent)).toEqual(["LY-12OZ-XANH"]);
    expect(screen.queryByRole("button", { name: /Lọc Khách hàng/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Tạo mới/ })).toBeNull();
  });

  it("SKU đang dùng mà quy cách gốc đã ngừng xuất bản → nói ngay ở ô trạng thái", async () => {
    setup({ items: [skuItem({ sourceStatus: "UNPUBLISHED" })] });
    const row = within(await rowOf("LY-12OZ-XANH"));
    expect(row.getByText("Không bán được: quy cách gốc chưa xuất bản")).toBeInTheDocument();
  });
});

describe("CustomerSkuList — lọc, sắp xếp", () => {
  it("mặc định chỉ gửi trang và cỡ trang", async () => {
    const { last } = setup();
    await rowOf("LY-12OZ-XANH");
    expect(last()).toEqual({ page: "0", size: "15" });
  });

  it("lọc trong cột gửi đúng tham số, về trang 1, hiện viên và bỏ riêng được", async () => {
    const { user, last } = setup({ searchParams: "?kPage=3" });
    await rowOf("LY-12OZ-XANH");
    expect(last().page).toBe("2");
    await user.click(screen.getByRole("button", { name: "Lọc Quy cách gốc" }));
    await user.type(screen.getByPlaceholderText("Tìm theo SKU quy cách gốc…"), "12oz");
    await waitFor(() => expect(last()).toMatchObject({ sourceSku: "12oz", page: "0" }));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Xoá Quy cách gốc" }));
    // Trang 1 không lọc đã có trong bộ nhớ nên không gọi lại; viên và tham số trên URL thì mất
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Xoá Quy cách gốc" })).toBeNull(),
    );
  });

  it("mọi lọc trên URL đi vào một lần gọi; ngày gõ sai thì bỏ qua", async () => {
    const { calls } = setup({
      searchParams: `?kQ=xanh&kSku=LY&kName=logo&kProduct=giấy&kCustomer=${CUSTOMER_ID}&kProductId=${PRODUCT_ID}&kStatus=ACTIVE,BLOCKED&kFrom=2026-12-01&kTo=2026-02-31&kSort=sku,desc`,
    });
    await rowOf("LY-12OZ-XANH");
    const sent = calls[0] ?? new URLSearchParams();
    expect(sent.getAll("status")).toEqual(["ACTIVE", "BLOCKED"]);
    expect(Object.fromEntries(sent)).toMatchObject({
      q: "xanh",
      sku: "LY",
      name: "logo",
      product: "giấy",
      customerId: CUSTOMER_ID,
      productId: PRODUCT_ID,
      createdFrom: "2026-12-01",
      sort: "sku,desc",
    });
    expect(sent.has("createdTo")).toBe(false);
    // Lọc theo sản phẩm mở từ trang khác: viên hiện tên, không hiện id
    expect(screen.getByText("Của sản phẩm")).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(PRODUCT_ID);
  });

  it("bấm tiêu đề cột → sắp xếp ở máy chủ theo tên tham số của BE; cột khách không sắp xếp được", async () => {
    const { user, last } = setup();
    await rowOf("LY-12OZ-XANH");
    const header = screen.getByRole("columnheader", { name: /Sản phẩm/ });
    await user.click(within(header).getByRole("button", { name: /^(Sắp xếp.*)?Sản phẩm/ }));
    await waitFor(() => expect(last().sort).toBe("productName,asc"));
    const customer = within(screen.getByRole("columnheader", { name: /Khách hàng/ }));
    expect(customer.getByRole("button", { name: /^Khách hàng$/ })).toBeDisabled();
  });

  it("lọc không ra → bảng và tiêu đề còn đó, bấm Bỏ bộ lọc thì gọi lại không lọc", async () => {
    const { user, last } = setup({ items: [], searchParams: "?kSku=zzz&kStatus=OBSOLETE" });
    expect(
      await screen.findByText("Không SKU khách nào khớp bộ lọc hiện tại."),
    ).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /Quy cách gốc/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Bỏ bộ lọc" }));
    await waitFor(() => expect(last()).toEqual({ page: "0", size: "15" }));
  });

  it("chưa có SKU nào → nói khi nào có, không có nút bỏ lọc", async () => {
    setup({ items: [] });
    expect(await screen.findByText("Chưa có SKU khách")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Bỏ bộ lọc" })).toBeNull();
  });

  it("lỗi tải → câu lỗi và nút Thử lại", async () => {
    const { user, calls } = setup({ failing: true });
    expect(await screen.findByText("Không tải được danh sách SKU khách")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    await waitFor(() => expect(calls).toHaveLength(2));
  });
});

describe("CustomerSkuList — ẩn hiện cột", () => {
  it("bản lưu có cột lạ và thiếu cột khoá → vẫn có SKU và Thao tác; viên x/y, bỏ thì hiện lại đủ", async () => {
    localStorage.setItem(
      STORAGE_KEYS.adminCustomerSkusConfig,
      JSON.stringify({ visibleColumns: ["cot-cu", "name", "status"] }),
    );
    const { user } = setup();
    await rowOf("LY-12OZ-XANH");
    expect(screen.queryByRole("columnheader", { name: /Ngày tạo/ })).toBeNull();
    expect(screen.getByRole("columnheader", { name: "Thao tác" })).toBeInTheDocument();
    expect(screen.getByText("3/7")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Xoá Cột hiển thị" }));
    expect(await screen.findByRole("columnheader", { name: /Ngày tạo/ })).toBeInTheDocument();
  });
});

describe("CustomerSkuList — thao tác", () => {
  const open = async (user: ReturnType<typeof userEvent.setup>, code: string) =>
    user.click(await screen.findByRole("button", { name: `Thao tác với SKU ${code}` }));

  it("Quản lý kinh doanh: tạm chặn hỏi lại rồi mới gửi", async () => {
    const { user, post } = setup();
    await open(user, "LY-12OZ-XANH");
    await user.click(await screen.findByRole("button", { name: "Tạm chặn" }));
    const dialog = await screen.findByRole("dialog", { name: "Tạm chặn SKU LY-12OZ-XANH?" });
    expect(post).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Tạm chặn" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`/customer-skus/${skuItem().id}/blocking`),
    );
    expect(push).not.toHaveBeenCalled();
  });

  it("Sale chỉ có Xem chi tiết", async () => {
    const { user } = setup({ role: "sale" });
    await open(user, "LY-12OZ-XANH");
    expect(await screen.findByRole("link", { name: "Xem chi tiết" })).toBeInTheDocument();
    for (const name of ["Tạm chặn", "Kích hoạt lại", "Ngừng dùng"])
      expect(screen.queryByRole("button", { name })).toBeNull();
  });

  it("SKU tạm chặn của quy cách chưa xuất bản: Kích hoạt lại hiện nhưng khoá kèm lý do", async () => {
    const { user } = setup({
      items: [skuItem({ status: "BLOCKED", sourceStatus: "UNPUBLISHED" })],
    });
    await open(user, "LY-12OZ-XANH");
    expect(await screen.findByRole("button", { name: /Kích hoạt lại/ })).toBeDisabled();
    expect(screen.getByText(/chưa kích hoạt lại được/)).toBeInTheDocument();
  });
});
